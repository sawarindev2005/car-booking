package com.example.carbooking;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.example.carbooking.entity.Booking;
import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.repository.BookingRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

/** กติกาจำนวนวันจอง (app.booking.*) และ optimistic locking ของ booking */
class BookingLimitsAndLockingTest extends ApiTestBase {
    @Autowired BookingRepository bookingRepository;

    private int book(LocalDate s, LocalDate e) throws Exception {
        return mvc.perform(post("/api/bookings").header("Authorization", user1).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"carId\":1,\"startDate\":\"" + s + "\",\"endDate\":\"" + e + "\"}"))
                .andReturn().getResponse().getStatus();
    }

    @Test
    void rentalLongerThanMax_isRejected_butExactlyMaxIsAllowed() throws Exception {
        LocalDate s = LocalDate.now().plusDays(3);
        assertEquals(400, book(s, s.plusDays(31)));
        assertEquals(201, book(s, s.plusDays(30)));
    }

    @Test
    void bookingTooFarAhead_isRejected() throws Exception {
        LocalDate s = LocalDate.now().plusDays(366);
        assertEquals(400, book(s, s.plusDays(2)));
        // ไกลแค่ไหนก็กันรถไว้ไม่ได้: ปี 9999 เคยจองได้ก่อนมีกติกานี้
        assertEquals(400, book(LocalDate.of(9999, 1, 1), LocalDate.of(9999, 12, 31)));
    }

    @Test
    void carSearch_usesSameDateRules() throws Exception {
        LocalDate s = LocalDate.now().plusDays(3);
        mvc.perform(get("/api/cars").param("startDate", s.toString()).param("endDate", s.plusDays(31).toString()))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/cars").param("startDate", s.toString()).param("endDate", s.plusDays(30).toString()))
                .andExpect(status().isOk());
    }

    @Test
    void staleBookingUpdate_failsInsteadOfOverwriting() throws Exception {
        long id = createBooking(user1, 1, 10, 2);
        Booking stale = bookingRepository.findById(id).orElseThrow();   // สำเนาที่ "อ่านไว้ก่อน" (version 0)

        adminStatus(id, "CONFIRMED", 200);                                // อีกคนแก้ไปก่อน → version 1
        assertEquals(stale.getVersion() + 1, bookingRepository.findById(id).orElseThrow().getVersion());

        stale.setStatus(BookingStatus.CANCELLED);                         // บันทึกจากสำเนาเก่า ต้องไม่ทับ
        assertThrows(ObjectOptimisticLockingFailureException.class, () -> bookingRepository.save(stale));
        assertEquals(BookingStatus.CONFIRMED, bookingRepository.findById(id).orElseThrow().getStatus());
    }
}
