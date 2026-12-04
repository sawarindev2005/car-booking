package com.example.carbooking.controller;

import com.example.carbooking.dto.*;
import com.example.carbooking.security.AuthUser;
import com.example.carbooking.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ReviewController {
    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    @PostMapping("/bookings/{id}/review")
    @ResponseStatus(HttpStatus.CREATED)
    public ReviewResponse create(@AuthenticationPrincipal AuthUser user, @PathVariable Long id,
                                 @Valid @RequestBody ReviewRequest req) {
        return reviewService.create(user.id(), id, req);
    }

    // สาธารณะ (GET /api/cars/** เปิดอยู่แล้วใน SecurityConfig)
    @GetMapping("/cars/{id}/reviews")
    public CarReviewsResponse forCar(@PathVariable Long id) {
        return reviewService.listForCar(id);
    }
}
