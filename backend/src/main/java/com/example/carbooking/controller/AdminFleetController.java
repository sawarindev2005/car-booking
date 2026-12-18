package com.example.carbooking.controller;

import com.example.carbooking.dto.FleetResponse;
import com.example.carbooking.dto.FleetSummaryResponse;
import com.example.carbooking.entity.CarType;
import com.example.carbooking.service.FleetService;
import com.example.carbooking.service.FleetService.FleetState;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// เฉพาะ ADMIN (กำหนดใน SecurityConfig: /api/admin/**)
@RestController
@RequestMapping("/api/admin/fleet")
public class AdminFleetController {
    private final FleetService fleetService;
    private final Clock clock;

    public AdminFleetController(FleetService fleetService, Clock clock) {
        this.fleetService = fleetService;
        this.clock = clock;
    }

    /**
     * ตารางรถ: from = วันแรก (ค่าเริ่มต้นวันนี้), days = จำนวนวัน (ค่าเริ่มต้น 14), onlyBusy = เฉพาะคันที่มีงาน/ซ่อม,
     * state = FREE (ว่างวันแรก) / BOOKED (มีการจอง) / MAINTENANCE (ซ่อม)
     */
    @GetMapping
    public FleetResponse fleet(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam(defaultValue = "14") int days,
                               @RequestParam(required = false) String keyword,
                               @RequestParam(required = false) CarType type,
                               @RequestParam(defaultValue = "false") boolean onlyBusy,
                               @RequestParam(required = false) FleetState state,
                               @RequestParam(defaultValue = "0") int page,
                               @RequestParam(defaultValue = "15") int size) {
        return fleetService.fleet(from != null ? from : LocalDate.now(clock), days, keyword, type, onlyBusy, state, page, size);
    }

    /** จำนวนรถแยกประเภท + รถว่างรายวัน (ใช้กับชิปตัวกรองและแถว "ว่างรวม") */
    @GetMapping("/summary")
    public FleetSummaryResponse summary(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                        @RequestParam(defaultValue = "14") int days,
                                        @RequestParam(required = false) String keyword) {
        return fleetService.summary(from != null ? from : LocalDate.now(clock), days, keyword);
    }
}
