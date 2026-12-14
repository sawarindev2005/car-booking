package com.example.carbooking.service;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.*;
import com.example.carbooking.exception.*;
import com.example.carbooking.repository.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import com.example.carbooking.repository.BookingSpecifications.SlipFilter;
import com.example.carbooking.repository.BookingSpecifications.Task;
import java.time.temporal.ChronoUnit;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import static com.example.carbooking.repository.BookingSpecifications.carType;
import static com.example.carbooking.repository.BookingSpecifications.startBetween;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BookingService {
    private final BookingRepository bookingRepository;
    private final CarRepository carRepository;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final ReviewRepository reviewRepository;
    private final ApplicationEventPublisher events;

    public BookingService(BookingRepository bookingRepository, CarRepository carRepository,
                          UserRepository userRepository, PaymentRepository paymentRepository,
                          ReviewRepository reviewRepository, ApplicationEventPublisher events) {
        this.bookingRepository = bookingRepository;
        this.carRepository = carRepository;
        this.userRepository = userRepository;
        this.paymentRepository = paymentRepository;
        this.reviewRepository = reviewRepository;
        this.events = events;
    }

    /**
     * สร้างการจอง — เช็กวันที่, สถานะรถ และการจองซ้อน "ใน transaction เดียวกับการบันทึก"
     * ล็อกแถวรถก่อน (FOR UPDATE) เพื่อให้คนที่จองรถคันเดียวกันพร้อมกันต้องรอคิว
     * ไม่งั้นสองคนอาจเช็กผ่านพร้อมกันแล้วบันทึกซ้อนกันได้
     */
    @Transactional
    public BookingResponse create(Long userId, BookingRequest req) {
        validateDates(req.startDate(), req.endDate());

        Car car = carRepository.findByIdForUpdate(req.carId())
                .orElseThrow(() -> new NotFoundException("ไม่พบรถที่ระบุ"));
        if (car.getStatus() != CarStatus.AVAILABLE) {
            throw new ConflictException("รถคันนี้ไม่พร้อมให้จอง (อยู่ระหว่างซ่อมบำรุง)");
        }
        if (bookingRepository.countOverlapping(car.getId(), BookingStatus.BLOCKING,
                req.startDate(), req.endDate()) > 0) {
            throw new ConflictException("รถคันนี้ถูกจองแล้วในช่วงวันที่เลือก");
        }

        User user = userRepository.findById(userId).orElseThrow(() -> new NotFoundException("ไม่พบผู้ใช้"));

        Booking booking = new Booking();
        booking.setUser(user);
        booking.setCar(car);
        booking.setStartDate(req.startDate());
        booking.setEndDate(req.endDate());
        booking.setTotalPrice(calculateTotal(car.getPricePerDay(), req.startDate(), req.endDate()));
        booking.setStatus(BookingStatus.PENDING);
        bookingRepository.save(booking);
        events.publishEvent(BookingEmailEvent.of(BookingEmailEvent.Type.CREATED, booking));   // ส่งเมลหลัง commit
        return toResponse(booking);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> myBookings(Long userId) {
        return toResponses(bookingRepository.findByUserIdOrderByCreatedAtDesc(userId));
    }

    /** ผู้ใช้ยกเลิกได้เฉพาะ booking ของตัวเองที่เป็น PENDING หรือ CONFIRMED */
    @Transactional
    public BookingResponse cancel(Long userId, Long bookingId) {
        Booking b = bookingRepository.findById(bookingId)
                .filter(x -> x.getUser().getId().equals(userId))   // ของคนอื่น = ทำเหมือนไม่มี (ไม่เปิดเผยว่ามีอยู่)
                .orElseThrow(() -> new NotFoundException("ไม่พบการจอง"));
        if (b.getStatus() != BookingStatus.PENDING && b.getStatus() != BookingStatus.CONFIRMED) {
            throw new ConflictException("ยกเลิกได้เฉพาะการจองที่รอดำเนินการหรือยืนยันแล้วเท่านั้น");
        }
        applyStatus(b, BookingStatus.CANCELLED);
        return toResponse(b);
    }

    // ---------- ฝั่ง admin ----------

    /** ตัวกรองร่วมของหน้าการจอง (ใช้ทั้งรายการและตัวเลขบนแท็บ) */
    public record AdminFilter(String keyword, CarType type, SlipFilter slip, LocalDate pickupFrom, LocalDate pickupTo) {
        Specification<Booking> spec() {
            Specification<Booking> s = BookingSpecifications.all();
            if (keyword != null && !keyword.isBlank()) s = s.and(BookingSpecifications.keyword(keyword));
            if (type != null) s = s.and(carType(type));
            if (slip != null) s = s.and(BookingSpecifications.slip(slip));
            if (pickupFrom != null || pickupTo != null) s = s.and(startBetween(pickupFrom, pickupTo));
            return s;
        }
    }

    /** sort: "startDate" = วันรับใกล้สุดก่อน, "-startDate" = ไกลสุดก่อน, "endDate" = กำหนดคืนใกล้สุดก่อน, อื่น ๆ = สร้างล่าสุดก่อน */
    @Transactional(readOnly = true)
    public PageResponse<BookingResponse> adminSearch(BookingStatus status, Task task, AdminFilter filter,
                                                     String sort, int page, int size) {
        Specification<Booking> spec = filter.spec();
        if (status != null) spec = spec.and(BookingSpecifications.hasStatus(status));
        if (task != null) spec = spec.and(BookingSpecifications.task(task, LocalDate.now()));
        Sort order = switch (sort == null ? "" : sort) {
            case "startDate" -> Sort.by("startDate").and(Sort.by("id"));
            case "-startDate" -> Sort.by("startDate").descending().and(Sort.by("id").descending());
            case "endDate" -> Sort.by("endDate").and(Sort.by("id"));
            default -> Sort.by("createdAt").descending().and(Sort.by("id").descending());
        };
        var result = bookingRepository.findAll(spec,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), order));
        return new PageResponse<>(toResponses(result.getContent()), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    /** ตัวเลขบนแท็บของหน้าการจอง ตามตัวกรองเดียวกับรายการ */
    @Transactional(readOnly = true)
    public BookingCountsResponse adminCounts(AdminFilter filter) {
        Specification<Booking> base = filter.spec();
        LocalDate today = LocalDate.now();
        Map<BookingStatus, Long> byStatus = new EnumMap<>(BookingStatus.class);
        for (BookingStatus s : BookingStatus.values()) {
            byStatus.put(s, bookingRepository.count(base.and(BookingSpecifications.hasStatus(s))));
        }
        return new BookingCountsResponse(
                byStatus.values().stream().mapToLong(Long::longValue).sum(), byStatus,
                bookingRepository.count(base.and(BookingSpecifications.task(Task.NEEDS_ACTION, today))),
                bookingRepository.count(base.and(BookingSpecifications.task(Task.SLIP, today))),
                bookingRepository.count(base.and(BookingSpecifications.task(Task.PICKUP, today))),
                bookingRepository.count(base.and(BookingSpecifications.task(Task.RETURN, today))));
    }

    @Transactional(readOnly = true)
    public BookingResponse adminGet(Long id) {
        return toResponse(bookingRepository.findById(id).orElseThrow(() -> new NotFoundException("ไม่พบการจอง")));
    }

    @Transactional
    public BookingResponse adminUpdateStatus(Long bookingId, BookingStatus next) {
        Booking b = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("ไม่พบการจอง"));
        applyStatus(b, next);
        return toResponse(b);
    }

    /**
     * จุดเดียวที่เปลี่ยนสถานะ booking: ตรวจ flow → บันทึก → จัดการผลข้างเคียง (สลิปที่รออยู่, อีเมล)
     * ทุกทางที่เปลี่ยนสถานะ (ผู้ใช้ยกเลิก, admin เปลี่ยน, อนุมัติสลิป) ต้องผ่านเมธอดนี้
     */
    @Transactional
    public void applyStatus(Booking b, BookingStatus next) {
        if (!b.getStatus().canTransitionTo(next)) {
            throw new ConflictException("เปลี่ยนสถานะจาก " + b.getStatus() + " เป็น " + next + " ไม่ได้");
        }
        b.setStatus(next);
        if (next == BookingStatus.CANCELLED) {
            // ยกเลิกแล้วสลิปที่ยังรอตรวจสอบไม่มีความหมาย
            paymentRepository.findFirstByBookingIdOrderByIdDesc(b.getId())
                    .filter(p -> p.getStatus() == PaymentStatus.WAITING)
                    .ifPresent(p -> p.setStatus(PaymentStatus.REJECTED));
            events.publishEvent(BookingEmailEvent.of(BookingEmailEvent.Type.CANCELLED, b));
        } else if (next == BookingStatus.CONFIRMED) {
            events.publishEvent(BookingEmailEvent.of(BookingEmailEvent.Type.CONFIRMED, b));
        }
    }

    // ---------- helper ----------

    private BookingResponse toResponse(Booking b) {
        return toResponses(List.of(b)).get(0);
    }

    /** แปลงหลาย booking พร้อมกัน โดยดึงสลิป/รีวิวเป็นก้อนเดียว (กัน N+1) */
    private List<BookingResponse> toResponses(List<Booking> bookings) {
        if (bookings.isEmpty()) return List.of();
        List<Long> ids = bookings.stream().map(Booking::getId).toList();
        Map<Long, Payment> latestPayment = new HashMap<>();
        for (Payment p : paymentRepository.findByBookingIdInOrderByIdAsc(ids)) {
            latestPayment.put(p.getBooking().getId(), p);   // เรียงเก่า→ใหม่ ตัวหลังทับตัวก่อน = สลิปล่าสุด
        }
        Set<Long> reviewed = new HashSet<>(reviewRepository.findReviewedBookingIds(ids));
        return bookings.stream()
                .map(b -> BookingResponse.from(b, latestPayment.get(b.getId()), reviewed.contains(b.getId())))
                .toList();
    }

    public static void validateDates(LocalDate start, LocalDate end) {
        if (start.isBefore(LocalDate.now())) throw new BadRequestException("วันรับรถต้องไม่น้อยกว่าวันนี้");
        if (!end.isAfter(start)) throw new BadRequestException("วันคืนรถต้องหลังวันรับรถ");
    }

    /** จำนวนวัน = วันคืน - วันรับ (เช่น 10→12 = 2 วัน) × ราคาต่อวัน */
    public static BigDecimal calculateTotal(BigDecimal pricePerDay, LocalDate start, LocalDate end) {
        return pricePerDay.multiply(BigDecimal.valueOf(ChronoUnit.DAYS.between(start, end)));
    }
}
