package com.example.carbooking.dto;

import com.example.carbooking.entity.BookingStatus;
import java.util.Map;

/** ตัวเลขบนแท็บหน้าการจอง: ทั้งหมด, แยกสถานะ, และงานที่ต้องจัดการ (สลิป/ส่งมอบ/รับคืน) */
public record BookingCountsResponse(long all, Map<BookingStatus, Long> byStatus,
                                    long needsAction, long slips, long pickups, long returns) {}
