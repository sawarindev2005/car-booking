package com.example.carbooking;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.example.carbooking.entity.Booking;
import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.repository.BookingRepository;
import com.example.carbooking.repository.CarRepository;
import com.example.carbooking.repository.UserRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class ReportApiTest extends ApiTestBase {
    @Autowired BookingRepository bookings;
    @Autowired CarRepository cars;
    @Autowired UserRepository users;

    private void seed(long carId, LocalDate start, LocalDate end, String price, BookingStatus status) {
        Booking b = new Booking();
        b.setUser(users.getReferenceById(2L));
        b.setCar(cars.getReferenceById(carId));
        b.setStartDate(start);
        b.setEndDate(end);
        b.setTotalPrice(new BigDecimal(price));
        b.setStatus(status);
        bookings.save(b);
    }

    @Test
    void revenue_sumsOnlyCompleted_groupedByReturnMonth_all12Months() throws Exception {
        int y = 2025;
        seed(1, LocalDate.of(y, 3, 8), LocalDate.of(y, 3, 10), "1600", BookingStatus.COMPLETED);
        seed(2, LocalDate.of(y, 3, 18), LocalDate.of(y, 3, 20), "2000", BookingStatus.COMPLETED);
        seed(1, LocalDate.of(y, 5, 1), LocalDate.of(y, 5, 3), "1600", BookingStatus.COMPLETED);
        seed(1, LocalDate.of(y, 3, 25), LocalDate.of(y, 3, 27), "9999", BookingStatus.CANCELLED);   // ไม่นับ
        seed(1, LocalDate.of(y, 4, 1), LocalDate.of(y, 4, 3), "8888", BookingStatus.CONFIRMED);     // ไม่นับ
        seed(1, LocalDate.of(y - 1, 3, 1), LocalDate.of(y - 1, 3, 3), "7777", BookingStatus.COMPLETED);   // คนละปี

        mvc.perform(get("/api/admin/reports/revenue?year=" + y).header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.year").value(y))
                .andExpect(jsonPath("$.total").value(5200.0))
                .andExpect(jsonPath("$.months", hasSize(12)))
                .andExpect(jsonPath("$.months[0].revenue").value(0))
                .andExpect(jsonPath("$.months[2].month").value(3))
                .andExpect(jsonPath("$.months[2].revenue").value(3600.0))
                .andExpect(jsonPath("$.months[2].bookings").value(2))
                .andExpect(jsonPath("$.months[3].revenue").value(0))
                .andExpect(jsonPath("$.months[4].revenue").value(1600.0));
    }

    @Test
    void revenue_defaultsToCurrentYear_andEmptyIsZero() throws Exception {
        mvc.perform(get("/api/admin/reports/revenue").header("Authorization", admin))
                .andExpect(jsonPath("$.year").value(LocalDate.now().getYear()))
                .andExpect(jsonPath("$.total").value(0)).andExpect(jsonPath("$.months", hasSize(12)));
    }

    @Test
    void popularCars_rankedByBookingCount_excludingCancelled() throws Exception {
        LocalDate d = LocalDate.now().plusDays(100);
        for (int i = 0; i < 3; i++) seed(2, d.plusDays(i * 5L), d.plusDays(i * 5L + 2), "1000", BookingStatus.COMPLETED);
        seed(1, d, d.plusDays(2), "800", BookingStatus.PENDING);
        for (int i = 0; i < 5; i++) seed(3, d.plusDays(i * 5L), d.plusDays(i * 5L + 2), "800", BookingStatus.CANCELLED);

        mvc.perform(get("/api/admin/reports/popular-cars?limit=5").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].carId").value(2)).andExpect(jsonPath("$[0].carName").value("Honda City"))
                .andExpect(jsonPath("$[0].bookings").value(3))
                .andExpect(jsonPath("$[1].carId").value(1)).andExpect(jsonPath("$[1].bookings").value(1));
        mvc.perform(get("/api/admin/reports/popular-cars?limit=1").header("Authorization", admin)).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void reportsAndUsers_adminOnly() throws Exception {
        for (String url : new String[]{"/api/admin/reports/revenue", "/api/admin/reports/popular-cars", "/api/admin/users"}) {
            mvc.perform(get(url).header("Authorization", user1)).andExpect(status().isForbidden());
            mvc.perform(get(url)).andExpect(status().isUnauthorized());
        }
    }

    @Test
    void adminUsers_listWithSearch_neverExposesPasswordHash() throws Exception {
        mvc.perform(get("/api/admin/users").header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements", greaterThanOrEqualTo(3)))
                .andExpect(jsonPath("$.content[0].passwordHash").doesNotExist())
                .andExpect(jsonPath("$.content[0].password").doesNotExist());
        mvc.perform(get("/api/admin/users?keyword=user2@").header("Authorization", admin))
                .andExpect(jsonPath("$.content", hasSize(1))).andExpect(jsonPath("$.content[0].email").value("user2@example.com"));
        mvc.perform(get("/api/admin/users?keyword=สมชาย").header("Authorization", admin))
                .andExpect(jsonPath("$.content[0].email").value("user1@example.com"));
        mvc.perform(get("/api/admin/users?keyword=nomatchxyz").header("Authorization", admin))
                .andExpect(jsonPath("$.content", hasSize(0)));
    }
}
