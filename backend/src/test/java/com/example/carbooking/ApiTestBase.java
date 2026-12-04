package com.example.carbooking;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** ตัวช่วยสำหรับ test ที่ยิงผ่าน HTTP: login, สร้าง booking, เปลี่ยนสถานะ, สร้างไฟล์ภาพปลอม */
@AutoConfigureMockMvc
abstract class ApiTestBase extends IntegrationTestBase {
    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper mapper;

    protected String user1, user2, admin;

    @BeforeEach
    void loginAll() throws Exception {
        user1 = login("user1@example.com", "User@1234");
        user2 = login("user2@example.com", "User@1234");
        admin = login("admin@carbooking.com", "Admin@1234");
    }

    protected String login(String email, String pw) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + pw + "\"}"))
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + mapper.readTree(body).get("token").asText();
    }

    protected long createBooking(String token, long carId, int startOffset, int days) throws Exception {
        LocalDate s = LocalDate.now().plusDays(startOffset);
        String res = mvc.perform(post("/api/bookings").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"carId\":" + carId + ",\"startDate\":\"" + s + "\",\"endDate\":\"" + s.plusDays(days) + "\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(res).get("id").asLong();
    }

    protected void adminStatus(long bookingId, String status, int expectedHttp) throws Exception {
        mvc.perform(patch("/api/admin/bookings/" + bookingId + "/status").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"" + status + "\"}"))
                .andExpect(status().is(expectedHttp));
    }

    /** ไฟล์ปลอมที่มี "ไบต์หัวไฟล์" ของชนิดนั้น ๆ (พอให้ผ่านการตรวจ magic bytes) */
    protected static byte[] jpeg(int size) {
        byte[] b = new byte[size];
        b[0] = (byte) 0xFF; b[1] = (byte) 0xD8; b[2] = (byte) 0xFF; b[3] = (byte) 0xE0;
        return b;
    }

    protected static byte[] png(int size) {
        byte[] b = new byte[size];
        byte[] sig = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
        System.arraycopy(sig, 0, b, 0, sig.length);
        return b;
    }

    protected static byte[] webp(int size) {
        byte[] b = new byte[size];
        byte[] sig = {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P'};
        System.arraycopy(sig, 0, b, 0, sig.length);
        return b;
    }
}
