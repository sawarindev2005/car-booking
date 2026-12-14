package com.example.carbooking.dto;

import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.entity.CarStatus;
import com.example.carbooking.entity.CarType;
import com.example.carbooking.entity.PaymentStatus;
import java.time.LocalDate;
import java.util.List;

/** ตารางรถ (แอดมิน): แถว = รถ, แต่ละแถวมีการจองที่ยังไม่จบในช่วงวันที่ขอ */
public record FleetResponse(LocalDate from, LocalDate to, List<Row> rows,
                            int page, int size, long totalElements, int totalPages) {

    public record Row(Long carId, String carName, String plateNumber, CarType type, CarStatus status,
                      List<Slot> bookings) {}

    public record Slot(Long bookingId, String userName, LocalDate startDate, LocalDate endDate,
                       BookingStatus status, PaymentStatus paymentStatus) {}
}
