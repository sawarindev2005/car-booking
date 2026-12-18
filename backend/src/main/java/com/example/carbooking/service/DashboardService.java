package com.example.carbooking.service;

import static com.example.carbooking.repository.CarSpecifications.availableBetween;
import static com.example.carbooking.repository.CarSpecifications.hasStatus;

import com.example.carbooking.dto.DashboardResponse;
import com.example.carbooking.entity.Booking;
import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.entity.CarStatus;
import com.example.carbooking.repository.BookingRepository;
import com.example.carbooking.repository.CarRepository;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {
    private static final int SAMPLE = 3;   // จำนวนตัวอย่างที่ส่งไปแสดงบนการ์ดงานวันนี้

    private final BookingRepository bookingRepository;
    private final CarRepository carRepository;
    private final BookingPolicy policy;

    public DashboardService(BookingRepository bookingRepository, CarRepository carRepository, BookingPolicy policy) {
        this.bookingRepository = bookingRepository;
        this.carRepository = carRepository;
        this.policy = policy;
    }

    @Transactional(readOnly = true)
    public DashboardResponse get() {
        Map<BookingStatus, Long> counts = new EnumMap<>(BookingStatus.class);
        for (BookingStatus s : BookingStatus.values()) counts.put(s, bookingRepository.countByStatus(s));

        // "ว่างวันนี้" = รถสถานะ AVAILABLE ที่ไม่มี booking คร่อมวันนี้ (นับวันนี้เป็นช่วง [วันนี้, พรุ่งนี้))
        LocalDate today = policy.today();
        long availableToday = carRepository.count(
                hasStatus(CarStatus.AVAILABLE).and(availableBetween(today, today.plusDays(1))));
        long maintenance = carRepository.count(hasStatus(CarStatus.MAINTENANCE));

        var oldestFirst = PageRequest.of(0, SAMPLE, Sort.by("startDate").and(Sort.by("id")));
        var dueFirst = PageRequest.of(0, SAMPLE, Sort.by("endDate").and(Sort.by("id")));
        // รับรถ: ยืนยันแล้วและถึงวันรับ (รวมเลยกำหนด); คืนรถ: กำลังใช้และครบกำหนดภายในพรุ่งนี้
        var pickups = bookingRepository.findByStatusAndStartDateLessThanEqual(BookingStatus.CONFIRMED, today, oldestFirst);
        var returns = bookingRepository.findByStatusAndEndDateLessThanEqual(BookingStatus.ACTIVE, today.plusDays(1), dueFirst);

        return new DashboardResponse(counts, availableToday, carRepository.count(), maintenance,
                carRepository.countWithoutImages(), tasks(pickups), tasks(returns));
    }

    private static DashboardResponse.TaskList tasks(Page<Booking> page) {
        return new DashboardResponse.TaskList(page.getTotalElements(), page.getContent().stream()
                .map(b -> new DashboardResponse.Task(b.getId(), b.getCar().getBrand() + " " + b.getCar().getModel(),
                        b.getCar().getPlateNumber(), b.getUser().getName(), b.getStartDate(), b.getEndDate()))
                .toList());
    }
}
