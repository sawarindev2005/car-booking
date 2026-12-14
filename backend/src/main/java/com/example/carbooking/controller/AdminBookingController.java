package com.example.carbooking.controller;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.entity.CarType;
import com.example.carbooking.repository.BookingSpecifications.SlipFilter;
import com.example.carbooking.repository.BookingSpecifications.Task;
import com.example.carbooking.service.BookingService;
import com.example.carbooking.service.BookingService.AdminFilter;
import com.example.carbooking.service.DashboardService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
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

    /**
     * รายการการจอง: status = สถานะ, task = งานที่ต้องจัดการ (NEEDS_ACTION/SLIP/PICKUP/RETURN),
     * keyword = เลขที่/ลูกค้า/รถ/ทะเบียน, type = ประเภทรถ, slip = สถานะสลิปล่าสุด,
     * pickupFrom/pickupTo = ช่วงวันรับรถ, sort = startDate / -startDate / (ค่าเริ่มต้น) สร้างล่าสุดก่อน
     */
    @GetMapping("/bookings")
    public PageResponse<BookingResponse> list(@RequestParam(required = false) BookingStatus status,
                                              @RequestParam(required = false) Task task,
                                              @RequestParam(required = false) String keyword,
                                              @RequestParam(required = false) CarType type,
                                              @RequestParam(required = false) SlipFilter slip,
                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate pickupFrom,
                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate pickupTo,
                                              @RequestParam(required = false) String sort,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        return bookingService.adminSearch(status, task, new AdminFilter(keyword, type, slip, pickupFrom, pickupTo),
                sort, page, size);
    }

    /** ตัวเลขบนแท็บ ตามตัวกรองเดียวกับรายการ (ไม่รวม status/task) */
    @GetMapping("/bookings/counts")
    public BookingCountsResponse counts(@RequestParam(required = false) String keyword,
                                        @RequestParam(required = false) CarType type,
                                        @RequestParam(required = false) SlipFilter slip,
                                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate pickupFrom,
                                        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate pickupTo) {
        return bookingService.adminCounts(new AdminFilter(keyword, type, slip, pickupFrom, pickupTo));
    }

    @GetMapping("/bookings/{id}")
    public BookingResponse get(@PathVariable Long id) {
        return bookingService.adminGet(id);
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
