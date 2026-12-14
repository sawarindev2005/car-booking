package com.example.carbooking;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** ตารางรถของแอดมิน (/api/admin/fleet) และการ์ด "งานวันนี้" ใน dashboard */
class FleetApiTest extends ApiTestBase {

    // seed: รถ 9 คัน (id 1-9) โดยคันที่ 9 (Suzuki Swift) อยู่ระหว่างซ่อมบำรุง

    @Test
    void fleet_requiresAdmin() throws Exception {
        mvc.perform(get("/api/admin/fleet")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/fleet").header("Authorization", user1)).andExpect(status().isForbidden());
    }

    @Test
    void fleet_listsEveryCar_withBookingsInsideTheWindowOnly() throws Exception {
        long inWindow = createBooking(user1, 1, 3, 2);     // วันที่ 3-5 อยู่ในช่วง 14 วัน
        createBooking(user2, 1, 20, 2);                     // วันที่ 20 อยู่นอกช่วง
        long cancelled = createBooking(user2, 2, 1, 1);
        adminStatus(cancelled, "CANCELLED", 200);           // ยกเลิกแล้วไม่กินวัน ไม่แสดง

        mvc.perform(get("/api/admin/fleet?size=50").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(9))
                .andExpect(jsonPath("$.rows", hasSize(9)))
                .andExpect(jsonPath("$.from").value(LocalDate.now().toString()))
                .andExpect(jsonPath("$.to").value(LocalDate.now().plusDays(13).toString()))
                .andExpect(jsonPath("$.rows[?(@.carId==1)].bookings[0].bookingId").value(hasItem((int) inWindow)))
                .andExpect(jsonPath("$.rows[?(@.carId==1)].bookings[*]", hasSize(1)))
                .andExpect(jsonPath("$.rows[?(@.carId==2)].bookings[*]", hasSize(0)))
                .andExpect(jsonPath("$.rows[?(@.carId==1)].bookings[0].status").value(hasItem("PENDING")));
    }

    @Test
    void fleet_paginatesSoLargeFleetsAreNeverTruncated() throws Exception {
        mvc.perform(get("/api/admin/fleet?size=4&page=0").header("Authorization", admin))
                .andExpect(jsonPath("$.rows", hasSize(4)))
                .andExpect(jsonPath("$.totalElements").value(9))
                .andExpect(jsonPath("$.totalPages").value(3));
        mvc.perform(get("/api/admin/fleet?size=4&page=2").header("Authorization", admin))
                .andExpect(jsonPath("$.rows", hasSize(1)));
    }

    @Test
    void fleet_filters_byKeyword_type_andOnlyBusy() throws Exception {
        createBooking(user1, 3, 2, 2);   // Camry มีงาน

        mvc.perform(get("/api/admin/fleet?keyword=tesla").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.rows[0].carName").value("Tesla Model 3"));
        mvc.perform(get("/api/admin/fleet?type=VAN").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1));

        // เฉพาะคันที่มีงาน = คันที่มี booking ในช่วง + คันที่ซ่อมบำรุง
        mvc.perform(get("/api/admin/fleet?onlyBusy=true").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.rows[*].status").value(hasItem("MAINTENANCE")))
                .andExpect(jsonPath("$.rows[*].carName").value(hasItem("Toyota Camry")));
    }

    @Test
    void fleet_customWindow_andInvalidDays() throws Exception {
        createBooking(user1, 1, 20, 2);
        String from = LocalDate.now().plusDays(18).toString();
        mvc.perform(get("/api/admin/fleet?days=7&from=" + from + "&size=50").header("Authorization", admin))
                .andExpect(jsonPath("$.rows[?(@.carId==1)].bookings[*]", hasSize(1)));

        mvc.perform(get("/api/admin/fleet?days=0").header("Authorization", admin)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/admin/fleet?days=60").header("Authorization", admin)).andExpect(status().isBadRequest());
    }

    @Test
    void fleet_stateFilter_freeBookedMaintenance() throws Exception {
        createBooking(user1, 1, 0, 2);   // คันที่ 1 ไม่ว่างวันนี้
        createBooking(user2, 2, 5, 2);   // คันที่ 2 ว่างวันนี้ แต่มีการจองในช่วง

        mvc.perform(get("/api/admin/fleet?state=FREE").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(7))
                .andExpect(jsonPath("$.rows[*].carId").value(not(hasItem(1))));
        mvc.perform(get("/api/admin/fleet?state=BOOKED").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(get("/api/admin/fleet?state=MAINTENANCE").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.rows[0].carId").value(9));
        mvc.perform(get("/api/admin/fleet?state=NOPE").header("Authorization", admin))
                .andExpect(status().isBadRequest());
    }

    @Test
    void fleetSummary_countsByType_andFreeCarsPerDay() throws Exception {
        createBooking(user1, 1, 0, 2);   // วันนี้-พรุ่งนี้ไม่ว่าง วันคืน (วันที่ 2) ว่าง
        long cancelled = createBooking(user2, 2, 0, 3);
        adminStatus(cancelled, "CANCELLED", 200); // ยกเลิกแล้วไม่นับ

        mvc.perform(get("/api/admin/fleet/summary?days=7").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.to").value(LocalDate.now().plusDays(6).toString()))
                .andExpect(jsonPath("$.types[*].total").value(sumsTo(9)))
                .andExpect(jsonPath("$.types[*].maintenance").value(sumsTo(1)))
                .andExpect(jsonPath("$.types[*].busy").value(sumsTo(1)))
                .andExpect(jsonPath("$.types[*].freeOnFirstDay").value(sumsTo(7)))
                .andExpect(jsonPath("$.types[*].freeByDay[1]").value(sumsTo(7)))
                .andExpect(jsonPath("$.types[*].freeByDay[2]").value(sumsTo(8)))
                .andExpect(jsonPath("$.types[0].freeByDay", hasSize(7)));

        mvc.perform(get("/api/admin/fleet/summary?keyword=tesla").header("Authorization", admin))
                .andExpect(jsonPath("$.types", hasSize(1)))
                .andExpect(jsonPath("$.types[0].total").value(1));
        mvc.perform(get("/api/admin/fleet/summary").header("Authorization", user1)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/fleet/summary?days=40").header("Authorization", admin)).andExpect(status().isBadRequest());
    }

    /** ผลรวมของรายการตัวเลขจาก JsonPath (เช่น ทุกประเภทรถรวมกัน) */
    private static org.hamcrest.Matcher<java.util.List<Integer>> sumsTo(int expected) {
        return new org.hamcrest.TypeSafeMatcher<>() {
            @Override protected boolean matchesSafely(java.util.List<Integer> items) {
                return items.stream().mapToInt(Integer::intValue).sum() == expected;
            }
            @Override public void describeTo(org.hamcrest.Description d) { d.appendText("sum = " + expected); }
        };
    }

    @Test
    void dashboard_todayTasks_pickupsAndReturns() throws Exception {
        mvc.perform(get("/api/admin/dashboard").header("Authorization", admin))
                .andExpect(jsonPath("$.maintenanceCars").value(1))
                .andExpect(jsonPath("$.pickups.total").value(0))
                .andExpect(jsonPath("$.returns.total").value(0));

        long pickup = createBooking(user1, 1, 0, 3);     // เริ่มวันนี้ ยืนยันแล้ว = รอส่งมอบ
        adminStatus(pickup, "CONFIRMED", 200);
        long ret = createBooking(user2, 2, 0, 1);        // คืนพรุ่งนี้ ใช้งานอยู่ = ใกล้คืน
        adminStatus(ret, "CONFIRMED", 200);
        adminStatus(ret, "ACTIVE", 200);
        long later = createBooking(user1, 3, 0, 5);      // คืนอีก 5 วัน ยังไม่ถึงกำหนด ไม่นับ
        adminStatus(later, "CONFIRMED", 200);
        adminStatus(later, "ACTIVE", 200);

        mvc.perform(get("/api/admin/dashboard").header("Authorization", admin))
                                .andExpect(jsonPath("$.pickups.total").value(1))         // เฉพาะ CONFIRMED ที่ถึงวันรับ (ที่เป็น ACTIVE แล้วไม่นับ)
                .andExpect(jsonPath("$.pickups.items[0].bookingId").value((int) pickup))
                .andExpect(jsonPath("$.returns.total").value(1))
                .andExpect(jsonPath("$.returns.items[0].bookingId").value((int) ret));
    }
}
