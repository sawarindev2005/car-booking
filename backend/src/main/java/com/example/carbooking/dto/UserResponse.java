package com.example.carbooking.dto;

import com.example.carbooking.entity.Role;
import com.example.carbooking.entity.User;
import java.time.LocalDateTime;

// ไม่มี passwordHash — ห้ามส่งออกไปเด็ดขาด
public record UserResponse(Long id, String name, String email, String phone, Role role, LocalDateTime createdAt) {
    public static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getRole(), u.getCreatedAt());
    }
}
