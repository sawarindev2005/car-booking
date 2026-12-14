package com.example.carbooking.service;

import static com.example.carbooking.repository.CarSpecifications.*;

import com.example.carbooking.dto.FleetResponse;
import com.example.carbooking.dto.FleetSummaryResponse;
import com.example.carbooking.entity.*;
import com.example.carbooking.exception.BadRequestException;
import com.example.carbooking.repository.BookingRepository;
import com.example.carbooking.repository.CarRepository;
import com.example.carbooking.repository.PaymentRepository;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** ตารางรถสำหรับแอดมิน: แบ่งหน้า + กรอง และดึงการจองของเฉพาะรถในหน้านั้น (ไม่ตกหล่นไม่ว่ามีรถกี่คัน) */
@Service
public class FleetService {
    static final int MAX_DAYS = 31;

    private final CarRepository carRepository;
    private final BookingRepository bookingRepository;
    private final PaymentRepository paymentRepository;

    public FleetService(CarRepository carRepository, BookingRepository bookingRepository,
                        PaymentRepository paymentRepository) {
        this.carRepository = carRepository;
        this.bookingRepository = bookingRepository;
        this.paymentRepository = paymentRepository;
    }

    /** ตัวกรองสถานะรถในช่วง: FREE = ว่างวันแรก, BOOKED = มีการจอง, IDLE = ไม่มีการจองทั้งช่วง, MAINTENANCE = ซ่อม */
    public enum FleetState { FREE, BOOKED, IDLE, MAINTENANCE }

    private static void checkDays(int days) {
        if (days < 1 || days > MAX_DAYS) throw new BadRequestException("จำนวนวันต้องอยู่ระหว่าง 1-" + MAX_DAYS);
    }

    private static Specification<Car> keywordSpec(String kw) {
        Specification<Car> spec = (root, q, cb) -> cb.conjunction();
        return kw != null && !kw.isBlank() ? spec.and(keyword(kw.trim())) : spec;
    }

    @Transactional(readOnly = true)
    public FleetResponse fleet(LocalDate from, int days, String keyword, CarType type, boolean onlyBusy,
                               FleetState state, int page, int size) {
        checkDays(days);
        LocalDate to = from.plusDays(days - 1L);

        Specification<Car> spec = keywordSpec(keyword);
        if (type != null) spec = spec.and(hasType(type));
        if (onlyBusy) spec = spec.and(busyBetween(from, to));
        if (state != null) spec = spec.and(switch (state) {
            case FREE -> freeOn(from);
            case BOOKED -> bookedBetween(from, to);
            case IDLE -> idleBetween(from, to);
            case MAINTENANCE -> hasStatus(CarStatus.MAINTENANCE);
        });

        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50),
                Sort.by("brand").and(Sort.by("model")).and(Sort.by("id")));
        var cars = carRepository.findAll(spec, pageable);

        Map<Long, List<Booking>> byCar = new HashMap<>();
        Map<Long, PaymentStatus> latestPayment = new HashMap<>();
        if (!cars.isEmpty()) {
            List<Long> carIds = cars.getContent().stream().map(Car::getId).toList();
            List<Booking> bookings = bookingRepository.findInWindow(carIds, BookingStatus.BLOCKING, from, to);
            bookings.forEach(b -> byCar.computeIfAbsent(b.getCar().getId(), k -> new ArrayList<>()).add(b));
            if (!bookings.isEmpty()) {
                // เรียงเก่า→ใหม่ ตัวหลังทับตัวก่อน = สลิปล่าสุดของการจองนั้น
                for (Payment p : paymentRepository.findByBookingIdInOrderByIdAsc(
                        bookings.stream().map(Booking::getId).toList())) {
                    latestPayment.put(p.getBooking().getId(), p.getStatus());
                }
            }
        }

        List<FleetResponse.Row> rows = cars.getContent().stream().map(c -> new FleetResponse.Row(
                c.getId(), c.getBrand() + " " + c.getModel(), c.getPlateNumber(), c.getType(), c.getStatus(),
                byCar.getOrDefault(c.getId(), List.of()).stream().map(b -> new FleetResponse.Slot(
                        b.getId(), b.getUser().getName(), b.getStartDate(), b.getEndDate(), b.getStatus(),
                        latestPayment.get(b.getId()))).collect(Collectors.toList()))).toList();

        return new FleetResponse(from, to, rows, cars.getNumber(), cars.getSize(),
                cars.getTotalElements(), cars.getTotalPages());
    }

    /**
     * นับรถแยกประเภท + จำนวนรถว่างรายวัน: query รถ 1 ครั้ง (เฉพาะ id/ประเภท/สถานะที่ใช้) และช่วงการจอง 1 ครั้ง
     * แล้วนับในหน่วยความจำ จึงเร็วพอแม้มีรถหลายร้อยคัน
     */
    @Transactional(readOnly = true)
    public FleetSummaryResponse summary(LocalDate from, int days, String keyword) {
        checkDays(days);
        LocalDate to = from.plusDays(days - 1L);

        List<Car> cars = carRepository.findAll(keywordSpec(keyword));
        Map<Long, List<LocalDate[]>> spans = new HashMap<>();
        for (Object[] r : bookingRepository.findSpansInWindow(BookingStatus.BLOCKING, from, to)) {
            spans.computeIfAbsent((Long) r[0], k -> new ArrayList<>())
                    .add(new LocalDate[] {(LocalDate) r[1], (LocalDate) r[2]});
        }

        Map<CarType, int[]> counts = new EnumMap<>(CarType.class);   // [total, maintenance, busy]
        Map<CarType, int[]> free = new EnumMap<>(CarType.class);     // ว่างรายวัน
        for (CarType t : CarType.values()) { counts.put(t, new int[3]); free.put(t, new int[days]); }

        for (Car c : cars) {
            int[] n = counts.get(c.getType());
            n[0]++;
            if (c.getStatus() == CarStatus.MAINTENANCE) { n[1]++; continue; }
            List<LocalDate[]> own = spans.getOrDefault(c.getId(), List.of());
            if (!own.isEmpty()) n[2]++;
            int[] f = free.get(c.getType());
            for (int i = 0; i < days; i++) {
                LocalDate d = from.plusDays(i);
                // วันคืนรถถือว่าว่าง (start <= d < end) ตรงกับกติกาการจองซ้อน
                if (own.stream().noneMatch(s -> !s[0].isAfter(d) && s[1].isAfter(d))) f[i]++;
            }
        }

        List<FleetSummaryResponse.TypeSummary> types = new ArrayList<>();
        for (CarType t : CarType.values()) {
            int[] n = counts.get(t);
            if (n[0] == 0) continue;
            int[] f = free.get(t);
            types.add(new FleetSummaryResponse.TypeSummary(t, n[0], n[1], f[0], n[2],
                    Arrays.stream(f).boxed().toList()));
        }
        return new FleetSummaryResponse(from, to, types);
    }
}
