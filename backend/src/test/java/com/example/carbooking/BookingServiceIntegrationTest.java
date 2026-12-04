package com.example.carbooking;

import static org.junit.jupiter.api.Assertions.*;

import com.example.carbooking.dto.BookingRequest;
import com.example.carbooking.dto.BookingResponse;
import com.example.carbooking.entity.*;
import com.example.carbooking.exception.*;
import com.example.carbooking.repository.*;
import com.example.carbooking.service.BookingService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;

/** ทดสอบ BookingService กับ MySQL จริง (seed: รถ id=1 Yaris 800/วัน, id=9 Swift = MAINTENANCE) */
class BookingServiceIntegrationTest extends IntegrationTestBase {
    static final long CAR = 1L;
    static final long MAINTENANCE_CAR = 9L;

    @Autowired BookingService service;
    @Autowired BookingRepository bookingRepository;
    @Autowired UserRepository userRepository;
    @Autowired CarRepository carRepository;

    Long user1;
    Long user2;
    // วันที่อ้างอิงในอนาคต: D+10 .. D+15
    final LocalDate base = LocalDate.now().plusDays(10);

    @BeforeEach
    void setUp() {
        bookingRepository.deleteAll();
        user1 = userRepository.findByEmail("user1@example.com").orElseThrow().getId();
        user2 = userRepository.findByEmail("user2@example.com").orElseThrow().getId();
    }

    private BookingRequest req(long carId, int startOffset, int endOffset) {
        return new BookingRequest(carId, base.plusDays(startOffset), base.plusDays(endOffset));
    }

    /** สร้าง booking ตรงลง DB ด้วยสถานะที่ต้องการ (ข้ามกฎ เพื่อเตรียมข้อมูลทดสอบ) */
    private Booking seed(Long userId, long carId, int startOffset, int endOffset, BookingStatus status) {
        Booking b = new Booking();
        b.setUser(userRepository.getReferenceById(userId));
        b.setCar(carRepository.getReferenceById(carId));
        b.setStartDate(base.plusDays(startOffset));
        b.setEndDate(base.plusDays(endOffset));
        b.setTotalPrice(BigDecimal.valueOf(1000));
        b.setStatus(status);
        return bookingRepository.save(b);
    }

    // ---------- สร้าง booking ----------

    @Test
    void create_success_computesTotalOnServer_andStartsPending() {
        BookingResponse r = service.create(user1, req(CAR, 0, 3));   // 3 วัน × 800
        assertEquals(0, new BigDecimal("2400").compareTo(r.totalPrice()));
        assertEquals(3, r.days());
        assertEquals(BookingStatus.PENDING, r.status());
        assertEquals(1, bookingRepository.count());
    }

    @Test
    void create_startInPast_rejected() {
        var past = new BookingRequest(CAR, LocalDate.now().minusDays(1), LocalDate.now().plusDays(2));
        assertThrows(BadRequestException.class, () -> service.create(user1, past));
        assertEquals(0, bookingRepository.count());
    }

    @Test
    void create_startToday_allowed() {
        var today = new BookingRequest(CAR, LocalDate.now(), LocalDate.now().plusDays(1));
        assertEquals(BookingStatus.PENDING, service.create(user1, today).status());
    }

    @ParameterizedTest
    @CsvSource({"0,0", "5,3"})   // วันคืนเท่ากับวันรับ / วันคืนก่อนวันรับ
    void create_endNotAfterStart_rejected(int start, int end) {
        assertThrows(BadRequestException.class, () -> service.create(user1, req(CAR, start, end)));
    }

    @ParameterizedTest(name = "จองเดิม 10→15 ชนกับ {0}→{1}")
    @CsvSource({"8,12", "12,18", "11,13", "5,20", "10,15"})   // ทับหัว, ทับท้าย, อยู่ข้างใน, คลุมทั้งหมด, เหมือนกันเป๊ะ
    void create_overlapping_rejected(int start, int end) {
        service.create(user1, req(CAR, 10, 15));
        assertThrows(ConflictException.class, () -> service.create(user2, req(CAR, start, end)));
        assertEquals(1, bookingRepository.count());
    }

    @ParameterizedTest(name = "จองเดิม 10→15 ต่อกันได้กับ {0}→{1}")
    @CsvSource({"5,10", "15,20"})   // คืนรถวันเดียวกับที่อีกคนรับรถ ถือว่าไม่ซ้อน
    void create_backToBack_allowed(int start, int end) {
        service.create(user1, req(CAR, 10, 15));
        assertDoesNotThrow(() -> service.create(user2, req(CAR, start, end)));
        assertEquals(2, bookingRepository.count());
    }

    @Test
    void create_sameDatesDifferentCar_allowed() {
        service.create(user1, req(CAR, 10, 15));
        assertDoesNotThrow(() -> service.create(user2, req(2L, 10, 15)));
    }

    @ParameterizedTest
    @EnumSource(value = BookingStatus.class, names = {"PENDING", "CONFIRMED", "ACTIVE"})
    void create_blockedByActiveStatuses(BookingStatus existing) {
        seed(user1, CAR, 10, 15, existing);
        assertThrows(ConflictException.class, () -> service.create(user2, req(CAR, 11, 12)));
    }

    @ParameterizedTest
    @EnumSource(value = BookingStatus.class, names = {"COMPLETED", "CANCELLED"})
    void create_notBlockedByFinishedStatuses(BookingStatus existing) {
        seed(user1, CAR, 10, 15, existing);
        assertDoesNotThrow(() -> service.create(user2, req(CAR, 11, 12)));
    }

    @Test
    void create_maintenanceCar_rejected() {
        assertThrows(ConflictException.class, () -> service.create(user1, req(MAINTENANCE_CAR, 0, 2)));
    }

    @Test
    void create_unknownCar_notFound() {
        assertThrows(NotFoundException.class, () -> service.create(user1, req(99999L, 0, 2)));
    }

    @Test
    void create_concurrentRequestsForSameCarAndDates_onlyOneSucceeds() throws Exception {
        int threads = 8;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger ok = new AtomicInteger();
        AtomicInteger conflict = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            Long uid = (i % 2 == 0) ? user1 : user2;
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                try {
                    service.create(uid, req(CAR, 20, 23));
                    ok.incrementAndGet();
                } catch (ConflictException e) {
                    conflict.incrementAndGet();
                }
                return null;
            }));
        }
        ready.await();
        go.countDown();   // ปล่อยทุก thread ยิงพร้อมกัน
        for (Future<?> f : futures) f.get(30, TimeUnit.SECONDS);
        pool.shutdown();

        assertEquals(1, ok.get());
        assertEquals(threads - 1, conflict.get());
        assertEquals(1, bookingRepository.count());
    }

    // ---------- ยกเลิก ----------

    @ParameterizedTest
    @EnumSource(value = BookingStatus.class, names = {"PENDING", "CONFIRMED"})
    void cancel_ownPendingOrConfirmed_succeeds(BookingStatus status) {
        Booking b = seed(user1, CAR, 10, 12, status);
        assertEquals(BookingStatus.CANCELLED, service.cancel(user1, b.getId()).status());
    }

    @ParameterizedTest
    @EnumSource(value = BookingStatus.class, names = {"ACTIVE", "COMPLETED", "CANCELLED"})
    void cancel_otherStatuses_rejected(BookingStatus status) {
        Booking b = seed(user1, CAR, 10, 12, status);
        assertThrows(ConflictException.class, () -> service.cancel(user1, b.getId()));
    }

    @Test
    void cancel_otherUsersBooking_notFound_andUnchanged() {
        Booking b = seed(user1, CAR, 10, 12, BookingStatus.PENDING);
        assertThrows(NotFoundException.class, () -> service.cancel(user2, b.getId()));
        assertEquals(BookingStatus.PENDING, bookingRepository.findById(b.getId()).orElseThrow().getStatus());
    }

    @Test
    void cancel_thenSameDatesBookableAgain() {
        Booking b = seed(user1, CAR, 10, 12, BookingStatus.PENDING);
        service.cancel(user1, b.getId());
        assertDoesNotThrow(() -> service.create(user2, req(CAR, 10, 12)));
    }

    @Test
    void myBookings_returnsOnlyOwn() {
        seed(user1, CAR, 10, 12, BookingStatus.PENDING);
        seed(user2, CAR, 20, 22, BookingStatus.PENDING);
        List<BookingResponse> mine = service.myBookings(user1);
        assertEquals(1, mine.size());
        assertEquals(user1, mine.get(0).userId());
    }

    // ---------- flow สถานะฝั่ง admin ----------

    @ParameterizedTest(name = "{0} → {1} ต้องผ่าน")
    @CsvSource({"PENDING,CONFIRMED", "PENDING,CANCELLED", "CONFIRMED,ACTIVE", "CONFIRMED,CANCELLED", "ACTIVE,COMPLETED"})
    void adminStatus_validTransitions(BookingStatus from, BookingStatus to) {
        Booking b = seed(user1, CAR, 10, 12, from);
        assertEquals(to, service.adminUpdateStatus(b.getId(), to).status());
    }

    @ParameterizedTest(name = "{0} → {1} ต้องถูกปฏิเสธ")
    @CsvSource({"PENDING,ACTIVE", "PENDING,COMPLETED", "CONFIRMED,COMPLETED", "CONFIRMED,PENDING",
            "ACTIVE,CANCELLED", "ACTIVE,CONFIRMED", "COMPLETED,ACTIVE", "COMPLETED,CANCELLED",
            "CANCELLED,PENDING", "CANCELLED,CONFIRMED", "PENDING,PENDING"})
    void adminStatus_invalidTransitions_rejected(BookingStatus from, BookingStatus to) {
        Booking b = seed(user1, CAR, 10, 12, from);
        assertThrows(ConflictException.class, () -> service.adminUpdateStatus(b.getId(), to));
        assertEquals(from, bookingRepository.findById(b.getId()).orElseThrow().getStatus());
    }

    @Test
    void adminStatus_unknownBooking_notFound() {
        assertThrows(NotFoundException.class, () -> service.adminUpdateStatus(99999L, BookingStatus.CONFIRMED));
    }

    // ---------- helper ราคา ----------

    @Test
    void calculateTotal_isDaysTimesPrice() {
        assertEquals(0, new BigDecimal("2501.00").compareTo(BookingService.calculateTotal(
                new BigDecimal("1250.50"), base, base.plusDays(2))));
    }
}
