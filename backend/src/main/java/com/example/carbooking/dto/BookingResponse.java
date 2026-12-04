package com.example.carbooking.dto;

import com.example.carbooking.entity.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

public record BookingResponse(
        Long id, Long carId, String carName, String plateNumber, String carImageUrl,
        Long userId, String userName, String userEmail,
        LocalDate startDate, LocalDate endDate, long days, BigDecimal pricePerDay, BigDecimal totalPrice,
        BookingStatus status, LocalDateTime createdAt,
        Long paymentId, PaymentStatus paymentStatus, boolean reviewed) {

    /** payment = สลิปล่าสุดของการจองนี้ (ถ้ามี), reviewed = รีวิวแล้วหรือยัง */
    public static BookingResponse from(Booking b, Payment payment, boolean reviewed) {
        var car = b.getCar();
        var user = b.getUser();
        String img = car.getImages().stream().filter(CarImage::isPrimary).findFirst()
                .or(() -> car.getImages().stream().findFirst())
                .map(CarImage::getImageUrl).orElse(null);
        return new BookingResponse(b.getId(), car.getId(), car.getBrand() + " " + car.getModel(),
                car.getPlateNumber(), img, user.getId(), user.getName(), user.getEmail(),
                b.getStartDate(), b.getEndDate(), ChronoUnit.DAYS.between(b.getStartDate(), b.getEndDate()),
                car.getPricePerDay(), b.getTotalPrice(), b.getStatus(), b.getCreatedAt(),
                payment == null ? null : payment.getId(), payment == null ? null : payment.getStatus(), reviewed);
    }
}
