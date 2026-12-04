package com.example.carbooking.service;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.Role;
import com.example.carbooking.entity.User;
import com.example.carbooking.exception.ConflictException;
import com.example.carbooking.exception.UnauthorizedException;
import com.example.carbooking.repository.UserRepository;
import com.example.carbooking.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("อีเมลนี้ถูกใช้งานแล้ว");
        }
        User user = new User();
        user.setName(req.name().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setPhone(req.phone());
        user.setRole(Role.USER);   // สมัครเองได้เป็น USER เสมอ (ไม่รับ role จาก client)
        userRepository.save(user);
        return AuthResponse.of(jwtService.generate(user), UserResponse.from(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        // ข้อความเดียวกันทั้งกรณีไม่พบอีเมลและรหัสผ่านผิด เพื่อไม่ให้เดาว่าอีเมลไหนมีในระบบ
        User user = userRepository.findByEmail(req.email().trim().toLowerCase())
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> new UnauthorizedException("อีเมลหรือรหัสผ่านไม่ถูกต้อง"));
        return AuthResponse.of(jwtService.generate(user), UserResponse.from(user));
    }
}
