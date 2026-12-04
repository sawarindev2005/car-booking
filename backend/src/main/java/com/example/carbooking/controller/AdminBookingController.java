package com.example.carbooking.controller;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.service.BookingService;
import com.example.carbooking.service.DashboardService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

// เฉพาะ ADMIN (กำหนดใน SecurityConfig: /api/admin/**)
@RestController
@RequestMapping("/api/admin")
public class AdminBookingController {
    private final BookingService bookingService;
    private final DashboardService dashboardService;

    public AdminBookingController(BookingService bookingService, DashboardService dashboardService) {
        this.bookingService = bookingService;
        this.dashboardService = dashboardService;
    }

    @GetMapping("/bookings")
    public PageResponse<BookingResponse> list(@RequestParam(required = false) BookingStatus status,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        return bookingService.adminList(status, page, size);
    }

    @PatchMapping("/bookings/{id}/status")
    public BookingResponse updateStatus(@PathVariable Long id, @Valid @RequestBody UpdateBookingStatusRequest req) {
        return bookingService.adminUpdateStatus(id, req.status());
    }

    @GetMapping("/dashboard")
    public DashboardResponse dashboard() {
        return dashboardService.get();
    }
}
