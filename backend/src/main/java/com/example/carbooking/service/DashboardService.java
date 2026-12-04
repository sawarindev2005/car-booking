package com.example.carbooking.service;

import static com.example.carbooking.repository.CarSpecifications.*;

import com.example.carbooking.dto.DashboardResponse;
import com.example.carbooking.entity.BookingStatus;
import com.example.carbooking.entity.CarStatus;
import com.example.carbooking.repository.BookingRepository;
import com.example.carbooking.repository.CarRepository;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {
    private final BookingRepository bookingRepository;
    private final CarRepository carRepository;

    public DashboardService(BookingRepository bookingRepository, CarRepository carRepository) {
        this.bookingRepository = bookingRepository;
        this.carRepository = carRepository;
    }

    @Transactional(readOnly = true)
    public DashboardResponse get() {
        Map<BookingStatus, Long> counts = new EnumMap<>(BookingStatus.class);
        for (BookingStatus s : BookingStatus.values()) counts.put(s, bookingRepository.countByStatus(s));

        // "ว่างวันนี้" = รถสถานะ AVAILABLE ที่ไม่มี booking คร่อมวันนี้ (นับวันนี้เป็นช่วง [วันนี้, พรุ่งนี้))
        LocalDate today = LocalDate.now();
        long availableToday = carRepository.count(
                hasStatus(CarStatus.AVAILABLE).and(availableBetween(today, today.plusDays(1))));
        return new DashboardResponse(counts, availableToday, carRepository.count());
    }
}
