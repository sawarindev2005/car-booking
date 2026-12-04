package com.example.carbooking.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

// ไม่มี totalPrice — ราคาคำนวณฝั่ง backend เท่านั้น
public record BookingRequest(@NotNull Long carId, @NotNull LocalDate startDate, @NotNull LocalDate endDate) {
}
