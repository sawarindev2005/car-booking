package com.example.carbooking.service;

import com.example.carbooking.dto.ReportDtos.*;
import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.repository.BookingRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportService {
    private final BookingRepository bookingRepository;

    public ReportService(BookingRepository bookingRepository) {
        this.bookingRepository = bookingRepository;
    }

    /** รายได้รายเดือน นับจาก booking ที่ COMPLETED โดยจัดเข้าเดือนของ "วันคืนรถ" (ครบ 12 เดือน เดือนที่ไม่มีข้อมูลเป็น 0) */
    @Transactional(readOnly = true)
    public RevenueReport revenue(int year) {
        BigDecimal[] revenue = new BigDecimal[12];
        long[] counts = new long[12];
        java.util.Arrays.fill(revenue, BigDecimal.ZERO);
        for (Object[] row : bookingRepository.revenueByMonth(BookingStatus.COMPLETED, year)) {
            int m = ((Number) row[0]).intValue() - 1;
            revenue[m] = (BigDecimal) row[1];
            counts[m] = ((Number) row[2]).longValue();
        }
        List<MonthlyRevenue> months = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (int i = 0; i < 12; i++) {
            months.add(new MonthlyRevenue(i + 1, revenue[i], counts[i]));
            total = total.add(revenue[i]);
        }
        return new RevenueReport(year, total, months);
    }

    /** รถยอดนิยม = จำนวนการจองมากสุด (ไม่นับที่ยกเลิก) */
    @Transactional(readOnly = true)
    public List<PopularCar> popularCars(int limit) {
        return bookingRepository.popularCars(BookingStatus.CANCELLED, PageRequest.of(0, Math.min(Math.max(limit, 1), 20)))
                .stream()
                .map(r -> new PopularCar((Long) r[0], r[1] + " " + r[2], ((Number) r[3]).longValue()))
                .toList();
    }
}
