package com.example.carbooking;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.MediaType;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mock.web.MockMultipartFile;

/** อีเมลถูกส่งแบบ @Async หลัง commit จึงใช้ timeout() รอ */
class EmailApiTest extends ApiTestBase {

    private SimpleMailMessage awaitMail(int nth) {
        ArgumentCaptor<SimpleMailMessage> c = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mailSender, timeout(5000).times(nth)).send(c.capture());
        return c.getAllValues().get(nth - 1);
    }

    @Test
    void createBooking_sendsMailToBooker() throws Exception {
        long b = createBooking(user1, 1, 10, 2);
        SimpleMailMessage m = awaitMail(1);
        org.junit.jupiter.api.Assertions.assertArrayEquals(new String[]{"user1@example.com"}, m.getTo());
        org.junit.jupiter.api.Assertions.assertTrue(m.getSubject().contains("ได้รับการจอง") && m.getSubject().contains("#" + b));
        org.junit.jupiter.api.Assertions.assertTrue(m.getText().contains("Toyota Yaris") && m.getText().contains("1600"));
    }

    @Test
    void confirm_sendsMail_viaAdminStatus_andViaPaymentApproval() throws Exception {
        long b1 = createBooking(user1, 1, 10, 2);
        awaitMail(1);
        adminStatus(b1, "CONFIRMED", 200);
        org.junit.jupiter.api.Assertions.assertTrue(awaitMail(2).getSubject().contains("ยืนยันแล้ว"));

        long b2 = createBooking(user2, 2, 10, 2);
        awaitMail(3);
        String res = mvc.perform(multipart("/api/bookings/" + b2 + "/payment")
                .file(new MockMultipartFile("slip", "s.jpg", "image/jpeg", jpeg(100))).header("Authorization", user2))
                .andReturn().getResponse().getContentAsString();
        long pid = mapper.readTree(res).get("id").asLong();
        mvc.perform(patch("/api/admin/payments/" + pid + "/approve").header("Authorization", admin)).andExpect(status().isOk());
        SimpleMailMessage m = awaitMail(4);
        org.junit.jupiter.api.Assertions.assertTrue(m.getSubject().contains("ยืนยันแล้ว"));
        org.junit.jupiter.api.Assertions.assertArrayEquals(new String[]{"user2@example.com"}, m.getTo());
    }

    @Test
    void cancel_sendsMail_byUserAndByAdmin() throws Exception {
        long b1 = createBooking(user1, 1, 10, 2);
        awaitMail(1);
        mvc.perform(patch("/api/bookings/" + b1 + "/cancel").header("Authorization", user1)).andExpect(status().isOk());
        org.junit.jupiter.api.Assertions.assertTrue(awaitMail(2).getSubject().contains("ยกเลิก"));

        long b2 = createBooking(user1, 2, 10, 2);
        awaitMail(3);
        adminStatus(b2, "CANCELLED", 200);
        org.junit.jupiter.api.Assertions.assertTrue(awaitMail(4).getSubject().contains("ยกเลิก"));
    }

    @Test
    void noMail_whenOperationFails() throws Exception {
        createBooking(user1, 1, 10, 2);
        awaitMail(1);
        LocalDate s = LocalDate.now().plusDays(11);
        mvc.perform(post("/api/bookings").header("Authorization", user2).contentType(MediaType.APPLICATION_JSON)
                .content("{\"carId\":1,\"startDate\":\"" + s + "\",\"endDate\":\"" + s.plusDays(1) + "\"}")).andExpect(status().isConflict());
        adminStatus(1, "ACTIVE", 404);
        Thread.sleep(500);
        verify(mailSender, times(1)).send(any(SimpleMailMessage.class));   // ยังมีแค่เมลแรก
    }

    @Test
    void mailFailure_doesNotBreakBooking() throws Exception {
        doThrow(new MailSendException("smtp down")).when(mailSender).send(any(SimpleMailMessage.class));
        long b = createBooking(user1, 1, 10, 2);   // ต้องจองสำเร็จแม้ส่งเมลไม่ได้
        verify(mailSender, timeout(5000)).send(any(SimpleMailMessage.class));
        mvc.perform(get("/api/bookings/my").header("Authorization", user1)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(b));
    }
}
