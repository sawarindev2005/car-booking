package com.example.carbooking.dto;

import com.example.carbooking.entity.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

// ข้อมูลที่ admin ส่งมาตอนเพิ่ม/แก้ไขรถ (validate ด้วย Bean Validation)
public record CarRequest(
        @NotBlank @Size(max = 50) String brand,
        @NotBlank @Size(max = 50) String model,
        @NotNull @Min(1990) @Max(2100) Integer year,
        @NotBlank @Size(max = 20) String plateNumber,
        @NotNull CarType type,
        @NotNull @Min(1) @Max(20) Integer seats,
        @NotNull Transmission transmission,
        @NotNull FuelType fuelType,
        @NotNull @DecimalMin("0.01") @Digits(integer = 8, fraction = 2) BigDecimal pricePerDay,
        @Size(max = 5000) String description,
        CarStatus status) {
}
