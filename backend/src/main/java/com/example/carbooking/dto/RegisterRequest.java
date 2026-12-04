package com.example.carbooking.dto;

import jakarta.validation.constraints.*;

public record RegisterRequest(
        @NotBlank @Size(max = 100) String name,
        @NotBlank @Email @Size(max = 150) String email,
        @NotBlank @Size(min = 8, max = 72, message = "รหัสผ่านต้องยาว 8-72 ตัวอักษร") String password,
        @Pattern(regexp = "^[0-9+\\-\\s]{8,20}$", message = "เบอร์โทรไม่ถูกต้อง") String phone) {
}
