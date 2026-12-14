package com.example.carbooking;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

/** หน้าการจองของแอดมิน: ค้นหา/กรอง/แท็บงานที่ต้องจัดการ/ตัวเลขบนแท็บ/ดูรายการเดียว */
class AdminBookingSearchTest extends ApiTestBase {

    private long uploadSlip(String token, long bookingId) throws Exception {
        String res = mvc.perform(multipart("/api/bookings/" + bookingId + "/payment")
                        .file(new MockMultipartFile("slip", "s.jpg", "image/jpeg", jpeg(200))).header("Authorization", token))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(res).get("id").asLong();
    }

    @Test
    void tasks_slipPickupReturn_andNeedsAction() throws Exception {
        long slip = createBooking(user1, 1, 5, 2);
        uploadSlip(user1, slip);                              // PENDING + สลิปรอตรวจ
        createBooking(user1, 2, 5, 2);                        // PENDING ยังไม่ส่งสลิป = ไม่ใช่งานของแอดมิน
        long pickup = createBooking(user2, 3, 0, 2);
        adminStatus(pickup, "CONFIRMED", 200);                // ถึงวันรับรถ
        long later = createBooking(user2, 4, 6, 2);
        adminStatus(later, "CONFIRMED", 200);                 // ยังไม่ถึงวันรับ
        long ret = createBooking(user2, 5, 0, 1);
        adminStatus(ret, "CONFIRMED", 200);
        adminStatus(ret, "ACTIVE", 200);                      // คืนพรุ่งนี้

        mvc.perform(get("/api/admin/bookings?task=SLIP").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value((int) slip))
                .andExpect(jsonPath("$.content[0].paymentStatus").value("WAITING"))
                .andExpect(jsonPath("$.content[0].paymentAt").isNotEmpty())
                .andExpect(jsonPath("$.content[0].userPhone").exists());
        mvc.perform(get("/api/admin/bookings?task=PICKUP").header("Authorization", admin))
                .andExpect(jsonPath("$.content[*].id").value(contains((int) pickup)));
        mvc.perform(get("/api/admin/bookings?task=RETURN").header("Authorization", admin))
                .andExpect(jsonPath("$.content[*].id").value(contains((int) ret)));
        mvc.perform(get("/api/admin/bookings?task=NEEDS_ACTION&sort=startDate").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[2].id").value((int) slip));   // วันรับไกลสุดอยู่ท้าย

        mvc.perform(get("/api/admin/bookings/counts").header("Authorization", admin))
                .andExpect(jsonPath("$.all").value(5))
                .andExpect(jsonPath("$.byStatus.PENDING").value(2))
                .andExpect(jsonPath("$.byStatus.CONFIRMED").value(2))
                .andExpect(jsonPath("$.byStatus.ACTIVE").value(1))
                .andExpect(jsonPath("$.needsAction").value(3))
                .andExpect(jsonPath("$.slips").value(1))
                .andExpect(jsonPath("$.pickups").value(1))
                .andExpect(jsonPath("$.returns").value(1));
    }

    @Test
    void slipFilter_usesLatestSlipOnly() throws Exception {
        long b = createBooking(user1, 1, 3, 2);
        long p = uploadSlip(user1, b);
        mvc.perform(patch("/api/admin/payments/" + p + "/reject").header("Authorization", admin)).andExpect(status().isOk());
        createBooking(user1, 2, 3, 2);   // ยังไม่ส่งสลิป

        mvc.perform(get("/api/admin/bookings?slip=REJECTED").header("Authorization", admin))
                .andExpect(jsonPath("$.content[*].id").value(contains((int) b)));
        mvc.perform(get("/api/admin/bookings?slip=NONE").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1));

        uploadSlip(user1, b);   // ส่งใหม่ → สลิปล่าสุดรอตรวจ ไม่ใช่ "ไม่ผ่าน" แล้ว
        mvc.perform(get("/api/admin/bookings?slip=REJECTED").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get("/api/admin/bookings?slip=WAITING").header("Authorization", admin))
                .andExpect(jsonPath("$.content[*].id").value(contains((int) b)));
    }

    @Test
    void keyword_type_pickupRange_andSort() throws Exception {
        long camry = createBooking(user1, 3, 2, 2);
        long yaris = createBooking(user2, 1, 8, 2);

        mvc.perform(get("/api/admin/bookings?keyword=camry").header("Authorization", admin))
                .andExpect(jsonPath("$.content[*].id").value(contains((int) camry)));
        mvc.perform(get("/api/admin/bookings").param("keyword", "#" + yaris).header("Authorization", admin))   // #id
                .andExpect(jsonPath("$.content[*].id").value(hasItem((int) yaris)));
        mvc.perform(get("/api/admin/bookings?keyword=user2@").header("Authorization", admin))
                .andExpect(jsonPath("$.content[*].id").value(contains((int) yaris)));

        String type = mapper.readTree(mvc.perform(get("/api/admin/bookings/" + camry).header("Authorization", admin))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("carType").asText();
        mvc.perform(get("/api/admin/bookings?type=" + type).header("Authorization", admin))
                .andExpect(jsonPath("$.content[*].id").value(hasItem((int) camry)));

        String from = LocalDate.now().plusDays(5).toString();
        mvc.perform(get("/api/admin/bookings?pickupFrom=" + from).header("Authorization", admin))
                .andExpect(jsonPath("$.content[*].id").value(contains((int) yaris)));
        mvc.perform(get("/api/admin/bookings?sort=-startDate").header("Authorization", admin))
                .andExpect(jsonPath("$.content[0].id").value((int) yaris));
        mvc.perform(get("/api/admin/bookings/counts?keyword=camry").header("Authorization", admin))
                .andExpect(jsonPath("$.all").value(1));

        mvc.perform(get("/api/admin/bookings/99999").header("Authorization", admin)).andExpect(status().isNotFound());
        mvc.perform(get("/api/admin/bookings/" + camry).header("Authorization", user1)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/bookings?task=NOPE").header("Authorization", admin)).andExpect(status().isBadRequest());
    }

    @Test
    void dashboard_countsCarsWithoutImages_andFleetIdleFilter() throws Exception {
        mvc.perform(get("/api/admin/dashboard").header("Authorization", admin))
                .andExpect(jsonPath("$.carsWithoutImages").value(greaterThanOrEqualTo(0)));

        createBooking(user1, 1, 3, 2);
        // ว่างทั้งช่วง = ไม่ซ่อม (8 คัน) และไม่มีการจอง (ลบคันที่ 1)
        mvc.perform(get("/api/admin/fleet?state=IDLE").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(7))
                .andExpect(jsonPath("$.rows[*].carId").value(not(hasItem(1))));
    }
}
