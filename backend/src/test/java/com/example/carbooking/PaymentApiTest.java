package com.example.carbooking;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;

class PaymentApiTest extends ApiTestBase {

    private ResultActions uploadSlip(String token, long bookingId, String name, byte[] bytes) throws Exception {
        return mvc.perform(multipart("/api/bookings/" + bookingId + "/payment")
                .file(new MockMultipartFile("slip", name, "image/jpeg", bytes)).header("Authorization", token));
    }

    private long uploadOk(String token, long bookingId) throws Exception {
        String res = uploadSlip(token, bookingId, "slip.jpg", jpeg(500)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return mapper.readTree(res).get("id").asLong();
    }

    private JsonNode myBooking(String token, long bookingId) throws Exception {
        String res = mvc.perform(get("/api/bookings/my").header("Authorization", token)).andReturn().getResponse().getContentAsString();
        for (JsonNode n : mapper.readTree(res)) if (n.get("id").asLong() == bookingId) return n;
        throw new AssertionError("booking not found");
    }

    @Test
    void upload_createsWaitingPayment_withServerSideAmount() throws Exception {
        long b = createBooking(user1, 1, 10, 3);   // 3 วัน × 800
        uploadSlip(user1, b, "slip.jpg", jpeg(500)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("WAITING"))
                .andExpect(jsonPath("$.amount").value(2400.0))
                .andExpect(jsonPath("$.bookingId").value(b));
        JsonNode mine = myBooking(user1, b);
        org.junit.jupiter.api.Assertions.assertEquals("WAITING", mine.get("paymentStatus").asText());
        org.junit.jupiter.api.Assertions.assertEquals("PENDING", mine.get("status").asText());   // ยังไม่ยืนยันจนกว่า admin อนุมัติ
    }

    @Test
    void upload_validation() throws Exception {
        long b = createBooking(user1, 1, 10, 2);
        uploadSlip(user1, b, "slip.jpg", "not an image at all".getBytes()).andExpect(status().isBadRequest());
        uploadSlip(user1, b, "slip.jpg", jpeg(5 * 1024 * 1024 + 1)).andExpect(status().isBadRequest());
        uploadSlip(user2, b, "slip.jpg", jpeg(100)).andExpect(status().isNotFound());   // ของคนอื่น
        mvc.perform(multipart("/api/bookings/" + b + "/payment").file(new MockMultipartFile("slip", "s.jpg", "image/jpeg", jpeg(100))))
                .andExpect(status().isUnauthorized());
        mvc.perform(multipart("/api/bookings/" + b + "/payment").header("Authorization", user1)).andExpect(status().isBadRequest());   // ไม่มีไฟล์
        uploadSlip(user1, 99999, "slip.jpg", jpeg(100)).andExpect(status().isNotFound());
    }

    @Test
    void upload_secondWhileWaiting_conflict_butAllowedAfterReject() throws Exception {
        long b = createBooking(user1, 1, 10, 2);
        long p = uploadOk(user1, b);
        uploadSlip(user1, b, "again.jpg", jpeg(100)).andExpect(status().isConflict());

        mvc.perform(patch("/api/admin/payments/" + p + "/reject").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("REJECTED"));
        org.junit.jupiter.api.Assertions.assertEquals("REJECTED", myBooking(user1, b).get("paymentStatus").asText());

        long p2 = uploadOk(user1, b);   // อัปโหลดสลิปใหม่ได้
        org.junit.jupiter.api.Assertions.assertNotEquals(p, p2);
        org.junit.jupiter.api.Assertions.assertEquals("WAITING", myBooking(user1, b).get("paymentStatus").asText());
    }

    @Test
    void approve_confirmsBookingAutomatically() throws Exception {
        long b = createBooking(user1, 1, 10, 2);
        long p = uploadOk(user1, b);

        mvc.perform(patch("/api/admin/payments/" + p + "/approve").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.bookingStatus").value("CONFIRMED"));
        JsonNode mine = myBooking(user1, b);
        org.junit.jupiter.api.Assertions.assertEquals("CONFIRMED", mine.get("status").asText());
        org.junit.jupiter.api.Assertions.assertEquals("APPROVED", mine.get("paymentStatus").asText());

        mvc.perform(patch("/api/admin/payments/" + p + "/approve").header("Authorization", admin)).andExpect(status().isConflict());
        mvc.perform(patch("/api/admin/payments/" + p + "/reject").header("Authorization", admin)).andExpect(status().isConflict());
        uploadSlip(user1, b, "late.jpg", jpeg(100)).andExpect(status().isConflict());   // ยืนยันแล้วไม่ต้องอัปโหลดอีก
    }

    @Test
    void cancelWhileWaiting_rejectsPayment_andApproveIsBlocked() throws Exception {
        long b = createBooking(user1, 1, 10, 2);
        long p = uploadOk(user1, b);
        mvc.perform(patch("/api/bookings/" + b + "/cancel").header("Authorization", user1)).andExpect(status().isOk());

        org.junit.jupiter.api.Assertions.assertEquals("REJECTED", myBooking(user1, b).get("paymentStatus").asText());
        mvc.perform(patch("/api/admin/payments/" + p + "/approve").header("Authorization", admin)).andExpect(status().isConflict());
        uploadSlip(user1, b, "x.jpg", jpeg(100)).andExpect(status().isConflict());   // ยกเลิกแล้วอัปโหลดไม่ได้
    }

    @Test
    void slipVisibility_ownerAndAdminOnly() throws Exception {
        long b = createBooking(user1, 1, 10, 2);
        long p = uploadOk(user1, b);
        mvc.perform(get("/api/payments/" + p + "/slip").header("Authorization", user1))
                .andExpect(status().isOk()).andExpect(content().contentType("image/jpeg"))
                .andExpect(header().string("Cache-Control", containsString("no-store")));
        mvc.perform(get("/api/payments/" + p + "/slip").header("Authorization", admin)).andExpect(status().isOk());
        mvc.perform(get("/api/payments/" + p + "/slip").header("Authorization", user2)).andExpect(status().isNotFound());
        mvc.perform(get("/api/payments/" + p + "/slip")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminList_filtersByStatus_andRequiresAdmin() throws Exception {
        long b1 = createBooking(user1, 1, 10, 2);
        long b2 = createBooking(user2, 2, 10, 2);
        long p1 = uploadOk(user1, b1);
        uploadOk(user2, b2);
        mvc.perform(patch("/api/admin/payments/" + p1 + "/approve").header("Authorization", admin)).andExpect(status().isOk());

        mvc.perform(get("/api/admin/payments").header("Authorization", admin)).andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(get("/api/admin/payments?status=WAITING").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.content[0].bookingId").value(b2))
                .andExpect(jsonPath("$.content[0].userEmail").value("user2@example.com"));
        mvc.perform(get("/api/admin/payments").header("Authorization", user1)).andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/payments/" + p1 + "/approve").header("Authorization", user1)).andExpect(status().isForbidden());
    }
}
