package com.example.carbooking.dto;

import com.example.carbooking.entity.BookingStatus;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record DashboardResponse(Map<BookingStatus, Long> bookingsByStatus, long availableCarsToday, long totalCars,
                                long maintenanceCars, long carsWithoutImages, TaskList pickups, TaskList returns) {

    /** งานวันนี้: total = จำนวนทั้งหมด, items = ตัวอย่างไม่เกิน 3 รายการที่เร่งด่วนที่สุด */
    public record TaskList(long total, List<Task> items) {}

    public record Task(Long bookingId, String carName, String plateNumber, String userName,
                       LocalDate startDate, LocalDate endDate) {}
}
