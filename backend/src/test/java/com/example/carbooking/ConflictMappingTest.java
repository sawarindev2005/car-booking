package com.example.carbooking;

import static org.junit.jupiter.api.Assertions.*;

import com.example.carbooking.entity.Booking;
import com.example.carbooking.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

// unit test: การชนกันของข้อมูลต้องตอบ 409 ไม่ใช่ 500 (race ที่หลุดการเช็กในโค้ดไปชน constraint/version ใน DB)
class ConflictMappingTest {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    private final MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/test");

    @Test
    void optimisticLockFailure_is409() {
        var res = handler.handleOptimisticLock(new ObjectOptimisticLockingFailureException(Booking.class, 1L), req);
        assertEquals(409, res.getStatusCode().value());
    }

    @Test
    void uniqueConstraintViolation_is409_withoutLeakingSqlDetails() {
        var res = handler.handleIntegrity(
                new DataIntegrityViolationException("Duplicate entry 'a@b.com' for key 'uq_users_email'"), req);
        assertEquals(409, res.getStatusCode().value());
        assertFalse(res.getBody().message().contains("uq_users_email"));
    }
}
