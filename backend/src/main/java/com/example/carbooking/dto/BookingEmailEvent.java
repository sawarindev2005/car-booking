package com.example.carbooking.dto;

import com.example.carbooking.entity.Booking;
import java.math.BigDecimal;
import java.time.LocalDate;

// ข้อมูลที่ใช้เขียนอีเมล — คัดลอกค่าออกมาเป็น record เพื่อให้ส่งเบื้องหลังได้โดยไม่ต้องพึ่ง Hibernate session
public record BookingEmailEvent(Type type, Long bookingId, String to, String userName, String carName,
                                LocalDate startDate, LocalDate endDate, BigDecimal totalPrice) {
    public enum Type { CREATED, CONFIRMED, CANCELLED }

    public static BookingEmailEvent of(Type type, Booking b) {
        return new BookingEmailEvent(type, b.getId(), b.getUser().getEmail(), b.getUser().getName(),
                b.getCar().getBrand() + " " + b.getCar().getModel(), b.getStartDate(), b.getEndDate(), b.getTotalPrice());
    }
}
