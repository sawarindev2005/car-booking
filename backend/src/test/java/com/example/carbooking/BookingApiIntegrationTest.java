package com.example.carbooking;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.example.carbooking.repository.BookingRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/** ทดสอบ booking ผ่าน HTTP จริง (รวม security, validation, JSON) */
@AutoConfigureMockMvc
class BookingApiIntegrationTest extends IntegrationTestBase {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired BookingRepository bookingRepository;

    String user1, user2, admin;

    @BeforeEach
    void setUp() throws Exception {
        bookingRepository.deleteAll();
        user1 = login("user1@example.com", "User@1234");
        user2 = login("user2@example.com", "User@1234");
        admin = login("admin@carbooking.com", "Admin@1234");
    }

    private String login(String email, String pw) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + pw + "\"}"))
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + mapper.readTree(body).get("token").asText();
    }

    private String body(long carId, LocalDate s, LocalDate e) {
        return "{\"carId\":" + carId + ",\"startDate\":\"" + s + "\",\"endDate\":\"" + e + "\"}";
    }

    private long createBooking(String token, long carId, int startOffset, int days) throws Exception {
        LocalDate s = LocalDate.now().plusDays(startOffset);
        String res = mvc.perform(post("/api/bookings").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(body(carId, s, s.plusDays(days))))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(res).get("id").asLong();
    }

    private void setStatus(long id, String status, int expectedHttp) throws Exception {
        mvc.perform(patch("/api/admin/bookings/" + id + "/status").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"" + status + "\"}"))
                .andExpect(status().is(expectedHttp));
    }

    @Test
    void create_requiresLogin() throws Exception {
        LocalDate s = LocalDate.now().plusDays(5);
        mvc.perform(post("/api/bookings").contentType(MediaType.APPLICATION_JSON).content(body(1, s, s.plusDays(2))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void create_ignoresClientSuppliedPrice_andReturnsServerComputedTotal() throws Exception {
        LocalDate s = LocalDate.now().plusDays(5);
        String evil = "{\"carId\":1,\"startDate\":\"" + s + "\",\"endDate\":\"" + s.plusDays(2)
                + "\",\"totalPrice\":1,\"status\":\"CONFIRMED\",\"userId\":3}";
        mvc.perform(post("/api/bookings").header("Authorization", user1)
                        .contentType(MediaType.APPLICATION_JSON).content(evil))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalPrice").value(1600.0))   // 2 วัน × 800
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.userEmail").value("user1@example.com"));
    }

    @Test
    void create_invalidInputs() throws Exception {
        LocalDate s = LocalDate.now().plusDays(5);
        mvc.perform(post("/api/bookings").header("Authorization", user1).contentType(MediaType.APPLICATION_JSON)
                .content(body(1, LocalDate.now().minusDays(1), s))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/bookings").header("Authorization", user1).contentType(MediaType.APPLICATION_JSON)
                .content(body(1, s, s))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/bookings").header("Authorization", user1).contentType(MediaType.APPLICATION_JSON)
                .content("{\"carId\":1}")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.startDate").exists());
        mvc.perform(post("/api/bookings").header("Authorization", user1).contentType(MediaType.APPLICATION_JSON)
                .content("{\"carId\":1,\"startDate\":\"not-a-date\",\"endDate\":\"2030-01-01\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/bookings").header("Authorization", user1).contentType(MediaType.APPLICATION_JSON)
                .content(body(99999, s, s.plusDays(1)))).andExpect(status().isNotFound());
    }

    @Test
    void create_overlap_returns409() throws Exception {
        createBooking(user1, 2, 10, 5);
        LocalDate s = LocalDate.now().plusDays(12);
        mvc.perform(post("/api/bookings").header("Authorization", user2).contentType(MediaType.APPLICATION_JSON)
                        .content(body(2, s, s.plusDays(2))))
                .andExpect(status().isConflict());
    }

    @Test
    void my_showsOnlyOwnBookings_andCancelRules() throws Exception {
        long mine = createBooking(user1, 3, 10, 2);
        createBooking(user2, 4, 10, 2);

        mvc.perform(get("/api/bookings/my").header("Authorization", user1))
                .andExpect(status().isOk()).andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(mine));

        // ของคนอื่น → 404
        mvc.perform(patch("/api/bookings/" + mine + "/cancel").header("Authorization", user2))
                .andExpect(status().isNotFound());
        // ของตัวเอง → ยกเลิกได้ แล้วยกเลิกซ้ำไม่ได้
        mvc.perform(patch("/api/bookings/" + mine + "/cancel").header("Authorization", user1))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
        mvc.perform(patch("/api/bookings/" + mine + "/cancel").header("Authorization", user1))
                .andExpect(status().isConflict());
    }

    @Test
    void adminEndpoints_requireAdminRole() throws Exception {
        mvc.perform(get("/api/admin/bookings").header("Authorization", user1)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/dashboard").header("Authorization", user1)).andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/bookings/1/status").header("Authorization", user1)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"CONFIRMED\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/bookings")).andExpect(status().isUnauthorized());
    }

    @Test
    void admin_listFilterByStatus_andFullStatusFlow() throws Exception {
        long a = createBooking(user1, 5, 10, 2);
        long b = createBooking(user2, 6, 10, 2);

        setStatus(a, "ACTIVE", 409);      // ห้ามข้ามสถานะ
        setStatus(a, "CONFIRMED", 200);
        setStatus(a, "ACTIVE", 200);
        setStatus(a, "COMPLETED", 200);
        setStatus(a, "CANCELLED", 409);   // จบแล้วเปลี่ยนไม่ได้
        mvc.perform(patch("/api/admin/bookings/" + b + "/status").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"BOGUS\"}"))
                .andExpect(status().isBadRequest());

        mvc.perform(get("/api/admin/bookings").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2));
        mvc.perform(get("/api/admin/bookings?status=COMPLETED").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.content[0].id").value(a));
        mvc.perform(get("/api/admin/bookings?status=PENDING").header("Authorization", admin))
                .andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.content[0].id").value(b));
        mvc.perform(get("/api/admin/bookings?status=NOPE").header("Authorization", admin))
                .andExpect(status().isBadRequest());
    }

    @Test
    void dashboard_countsByStatus_andAvailableCarsToday() throws Exception {
        // seed: 9 คัน, 1 คัน MAINTENANCE → ว่างวันนี้ 8
        mvc.perform(get("/api/admin/dashboard").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCars").value(9))
                .andExpect(jsonPath("$.availableCarsToday").value(8))
                .andExpect(jsonPath("$.bookingsByStatus.PENDING").value(0))
                .andExpect(jsonPath("$.bookingsByStatus.CANCELLED").value(0));

        createBooking(user1, 1, 0, 2);   // รถ 1 เริ่มวันนี้ → ไม่ว่างวันนี้
        long future = createBooking(user2, 2, 10, 2);   // รถ 2 จองอนาคต → ยังว่างวันนี้
        setStatus(future, "CONFIRMED", 200);

        mvc.perform(get("/api/admin/dashboard").header("Authorization", admin))
                .andExpect(jsonPath("$.availableCarsToday").value(7))
                .andExpect(jsonPath("$.bookingsByStatus.PENDING").value(1))
                .andExpect(jsonPath("$.bookingsByStatus.CONFIRMED").value(1));
    }

    @Test
    void publicAvailability_showsBookedRange_andListFilterExcludesBookedCar() throws Exception {
        createBooking(user1, 1, 30, 3);   // รถ 1: 30→33 วันจากนี้
        LocalDate s = LocalDate.now().plusDays(30);

        mvc.perform(get("/api/cars/1/availability")).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].startDate").value(s.toString()))
                .andExpect(jsonPath("$[0].endDate").value(s.plusDays(3).toString()));
        mvc.perform(get("/api/cars/2/availability")).andExpect(jsonPath("$", hasSize(0)));

        // ค้นหาช่วงที่ทับ → รถ 1 หายไปจากผลลัพธ์; ช่วงที่ไม่ทับ → ยังอยู่
        mvc.perform(get("/api/cars?size=50&startDate=" + s.plusDays(1) + "&endDate=" + s.plusDays(5)))
                .andExpect(jsonPath("$.content[?(@.id==1)]", hasSize(0)))
                .andExpect(jsonPath("$.totalElements").value(7));
        mvc.perform(get("/api/cars?size=50&startDate=" + s.plusDays(3) + "&endDate=" + s.plusDays(5)))
                .andExpect(jsonPath("$.content[?(@.id==1)]", hasSize(1)));

        // ยกเลิกแล้ว → กลับมาว่าง
        mvc.perform(get("/api/bookings/my").header("Authorization", user1));
        long id = mapper.readTree(mvc.perform(get("/api/bookings/my").header("Authorization", user1))
                .andReturn().getResponse().getContentAsString()).get(0).get("id").asLong();
        mvc.perform(patch("/api/bookings/" + id + "/cancel").header("Authorization", user1)).andExpect(status().isOk());
        mvc.perform(get("/api/cars/1/availability")).andExpect(jsonPath("$", hasSize(0)));
    }
}
