package com.example.carbooking.dto;

import com.example.carbooking.entity.BookingStatus;
import java.util.Map;

public record DashboardResponse(Map<BookingStatus, Long> bookingsByStatus, long availableCarsToday, long totalCars) {
}
