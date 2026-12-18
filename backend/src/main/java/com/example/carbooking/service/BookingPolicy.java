package com.example.carbooking.service;

import com.example.carbooking.exception.BadRequestException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * กติกาวันที่ของการจอง (ใช้ทั้งตอนจองจริงและตอนค้นหารถว่าง ให้ตรงกันเสมอ)
 * - วันรับรถต้องไม่ใช่อดีต และไม่ไกลเกิน maxAdvanceDays
 * - วันคืนต้องหลังวันรับ และเช่าได้ไม่เกิน maxRentalDays
 *   (ถ้าไม่จำกัด คนเดียวจองยาวถึงปี 9999 ได้ รถคันนั้นจะถูกกันไว้ตลอดไปตั้งแต่สถานะ PENDING)
 */
@Component
public class BookingPolicy {
    private final Clock clock;
    private final int maxRentalDays;
    private final int maxAdvanceDays;

    public BookingPolicy(Clock clock,
                         @Value("${app.booking.max-rental-days}") int maxRentalDays,
                         @Value("${app.booking.max-advance-days}") int maxAdvanceDays) {
        this.clock = clock;
        this.maxRentalDays = maxRentalDays;
        this.maxAdvanceDays = maxAdvanceDays;
    }

    /** "วันนี้" ตามโซนเวลาของร้าน (app.timezone) ไม่ใช่ของเครื่องที่รัน */
    public LocalDate today() {
        return LocalDate.now(clock);
    }

    public int maxRentalDays() { return maxRentalDays; }
    public int maxAdvanceDays() { return maxAdvanceDays; }

    public void validateDates(LocalDate start, LocalDate end) {
        LocalDate today = today();
        if (start.isBefore(today)) throw new BadRequestException("วันรับรถต้องไม่น้อยกว่าวันนี้");
        if (!end.isAfter(start)) throw new BadRequestException("วันคืนรถต้องหลังวันรับรถ");
        if (start.isAfter(today.plusDays(maxAdvanceDays))) {
            throw new BadRequestException("จองล่วงหน้าได้ไม่เกิน " + maxAdvanceDays + " วัน");
        }
        if (ChronoUnit.DAYS.between(start, end) > maxRentalDays) {
            throw new BadRequestException("เช่าได้ครั้งละไม่เกิน " + maxRentalDays + " วัน");
        }
    }
}
