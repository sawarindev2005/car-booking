package com.example.carbooking.dto;

import java.time.LocalDate;

// ช่วงวันที่ถูกจองแล้ว: [startDate, endDate) — วันคืนรถ (endDate) ให้คนอื่นรับรถต่อได้
public record BookedRangeResponse(LocalDate startDate, LocalDate endDate) {
}
