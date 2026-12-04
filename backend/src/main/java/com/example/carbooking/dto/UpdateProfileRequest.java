package com.example.carbooking.dto;

import jakarta.validation.constraints.*;

public record UpdateProfileRequest(
        @NotBlank @Size(max = 100) String name,
        @Pattern(regexp = "^[0-9+\\-\\s]{8,20}$", message = "เบอร์โทรไม่ถูกต้อง") String phone) {
}
