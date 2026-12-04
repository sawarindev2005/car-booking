package com.example.carbooking.service;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.User;
import com.example.carbooking.exception.NotFoundException;
import com.example.carbooking.repository.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {
    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public UserResponse getMe(Long userId) {
        return UserResponse.from(find(userId));
    }

    @Transactional
    public UserResponse updateMe(Long userId, UpdateProfileRequest req) {
        User u = find(userId);
        u.setName(req.name().trim());
        u.setPhone(req.phone());
        return UserResponse.from(u);
    }

    /** รายชื่อผู้ใช้ทั้งหมด (admin) ค้นหาจากชื่อหรืออีเมลได้ */
    @Transactional(readOnly = true)
    public PageResponse<UserResponse> adminList(String keyword, int page, int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by("id").descending());
        var result = (keyword == null || keyword.isBlank()) ? userRepository.findAll(pageable)
                : userRepository.findByNameContainingIgnoreCaseOrEmailContainingIgnoreCase(keyword.trim(), keyword.trim(), pageable);
        return PageResponse.from(result, UserResponse::from);
    }

    private User find(Long id) {
        return userRepository.findById(id).orElseThrow(() -> new NotFoundException("ไม่พบผู้ใช้"));
    }
}
