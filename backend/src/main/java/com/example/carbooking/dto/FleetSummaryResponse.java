package com.example.carbooking.dto;

import com.example.carbooking.entity.CarType;
import java.time.LocalDate;
import java.util.List;

/**
 * ภาพรวมตารางรถ (แอดมิน) แยกตามประเภท สำหรับชิปตัวกรองและแถว "ว่างรวม"
 * freeOnFirstDay = ว่างในวันแรกของช่วง, busy = มีการจองในช่วง (ไม่นับคันที่ซ่อม),
 * freeByDay[i] = จำนวนรถที่ว่างในวัน from + i
 */
public record FleetSummaryResponse(LocalDate from, LocalDate to, List<TypeSummary> types) {

    public record TypeSummary(CarType type, int total, int maintenance, int freeOnFirstDay, int busy,
                              List<Integer> freeByDay) {}
}
