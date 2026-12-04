package com.example.carbooking.dto;

import com.example.carbooking.entity.Review;
import java.time.LocalDateTime;

// แสดงเฉพาะชื่อแรกของผู้รีวิว (ไม่เปิดเผยชื่อเต็ม/อีเมล)
public record ReviewResponse(Long id, String reviewerName, int rating, String comment, LocalDateTime createdAt) {
    public static ReviewResponse from(Review r) {
        String first = r.getUser().getName().trim().split("\\s+")[0];
        return new ReviewResponse(r.getId(), first, r.getRating(), r.getComment(), r.getCreatedAt());
    }
}
