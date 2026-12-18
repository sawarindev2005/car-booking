package com.example.carbooking.controller;

import com.example.carbooking.dto.PageResponse;
import com.example.carbooking.dto.ReportDtos.*;
import com.example.carbooking.dto.UserResponse;
import com.example.carbooking.service.ReportService;
import com.example.carbooking.service.UserService;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import org.springframework.web.bind.annotation.*;

// รายงานและรายชื่อผู้ใช้ (เฉพาะ ADMIN ตาม /api/admin/**)
@RestController
@RequestMapping("/api/admin")
public class AdminReportController {
    private final ReportService reportService;
    private final UserService userService;
    private final Clock clock;

    public AdminReportController(ReportService reportService, UserService userService, Clock clock) {
        this.reportService = reportService;
        this.userService = userService;
        this.clock = clock;
    }

    @GetMapping("/reports/revenue")
    public RevenueReport revenue(@RequestParam(required = false) Integer year) {
        return reportService.revenue(year != null ? year : LocalDate.now(clock).getYear());
    }

    @GetMapping("/reports/popular-cars")
    public List<PopularCar> popular(@RequestParam(defaultValue = "5") int limit) {
        return reportService.popularCars(limit);
    }

    @GetMapping("/users")
    public PageResponse<UserResponse> users(@RequestParam(required = false) String keyword,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "20") int size) {
        return userService.adminList(keyword, page, size);
    }
}
