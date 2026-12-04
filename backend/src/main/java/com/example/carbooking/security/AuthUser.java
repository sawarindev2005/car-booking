package com.example.carbooking.security;

import com.example.carbooking.entity.Role;

// ข้อมูลผู้ใช้ที่ login อยู่ (ดึงใน controller ด้วย @AuthenticationPrincipal AuthUser)
public record AuthUser(Long id, String email, Role role) {
}
