package com.example.carbooking.dto;

import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.entity.Payment;
import com.example.carbooking.entity.PaymentStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentResponse(Long id, Long bookingId, BookingStatus bookingStatus, String carName,
                              String userName, String userEmail, BigDecimal amount,
                              PaymentStatus status, boolean hasSlip, LocalDateTime createdAt) {
    public static PaymentResponse from(Payment p) {
        var b = p.getBooking();
        return new PaymentResponse(p.getId(), b.getId(), b.getStatus(),
                b.getCar().getBrand() + " " + b.getCar().getModel(), b.getUser().getName(), b.getUser().getEmail(),
                p.getAmount(), p.getStatus(), p.getSlipUrl() != null, p.getCreatedAt());
    }
}
