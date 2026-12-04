package com.example.carbooking.entity;

import java.util.List;

public enum BookingStatus {
    PENDING, CONFIRMED, ACTIVE, COMPLETED, CANCELLED;

    // สถานะที่ "กินวัน" ของรถ — ใช้เช็กการจองซ้อน (กฎธุรกิจข้อ 1)
    public static final List<BookingStatus> BLOCKING = List.of(PENDING, CONFIRMED, ACTIVE);

    /** Flow: PENDING → CONFIRMED → ACTIVE → COMPLETED (ยกเลิกได้จาก PENDING/CONFIRMED) ห้ามข้ามสถานะ */
    public boolean canTransitionTo(BookingStatus next) {
        return switch (this) {
            case PENDING -> next == CONFIRMED || next == CANCELLED;
            case CONFIRMED -> next == ACTIVE || next == CANCELLED;
            case ACTIVE -> next == COMPLETED;
            case COMPLETED, CANCELLED -> false;
        };
    }
}
