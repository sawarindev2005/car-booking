package com.example.carbooking;

import static org.junit.jupiter.api.Assertions.*;

import com.example.carbooking.exception.BadRequestException;
import com.example.carbooking.service.BookingPolicy;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

// unit test ล้วน ๆ: "วันนี้" ต้องเป็นวันของร้าน (Asia/Bangkok) ไม่ใช่วันของเครื่องที่รัน (มักเป็น UTC ในคอนเทนเนอร์)
class BookingPolicyTest {
    // 17 ธ.ค. 18:30 UTC = 18 ธ.ค. 01:30 เวลาไทย (ช่วงที่ UTC ยังเป็น "เมื่อวาน")
    private static final Instant AFTER_MIDNIGHT_TH = Instant.parse("2026-12-17T18:30:00Z");
    private static final LocalDate TH_TODAY = LocalDate.of(2026, 12, 18);

    private BookingPolicy policy() {
        return new BookingPolicy(Clock.fixed(AFTER_MIDNIGHT_TH, ZoneId.of("Asia/Bangkok")), 30, 365);
    }

    @Test
    void today_followsShopTimezone_notUtc() {
        assertEquals(LocalDate.of(2026, 12, 17), LocalDate.ofInstant(AFTER_MIDNIGHT_TH, ZoneId.of("UTC")));
        assertEquals(TH_TODAY, policy().today());
    }

    @Test
    void yesterdayInThailand_isPast_evenThoughItIsStillTodayInUtc() {
        assertThrows(BadRequestException.class, () -> policy().validateDates(TH_TODAY.minusDays(1), TH_TODAY.plusDays(1)));
        assertDoesNotThrow(() -> policy().validateDates(TH_TODAY, TH_TODAY.plusDays(1)));
    }

    @Test
    void limits_areInclusiveAtTheEdge() {
        var p = policy();
        assertDoesNotThrow(() -> p.validateDates(TH_TODAY.plusDays(365), TH_TODAY.plusDays(366)));
        assertThrows(BadRequestException.class, () -> p.validateDates(TH_TODAY.plusDays(366), TH_TODAY.plusDays(367)));
        assertDoesNotThrow(() -> p.validateDates(TH_TODAY, TH_TODAY.plusDays(30)));
        assertThrows(BadRequestException.class, () -> p.validateDates(TH_TODAY, TH_TODAY.plusDays(31)));
    }
}
