package com.example.carbooking.repository;

import com.example.carbooking.entity.Booking;
import com.example.carbooking.entity.BookingStatus;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long>, JpaSpecificationExecutor<Booking> {
    boolean existsByCarId(Long carId);

    /** ค้นหาฝั่งแอดมิน: โหลดรถ/ผู้ใช้มาพร้อมกัน (กัน N+1) */
    @Override
    @EntityGraph(attributePaths = {"car", "user"})
    Page<Booking> findAll(Specification<Booking> spec, Pageable pageable);

    // ช่วงวันที่ถูกจองแล้ว (ที่ยังไม่จบ) ของรถคันหนึ่ง สำหรับแสดงในปฏิทิน
    @Query("select b from Booking b where b.car.id = :carId and b.status in :statuses "
            + "and b.endDate >= :today order by b.startDate")
    List<Booking> findUpcomingByCar(@Param("carId") Long carId,
                                    @Param("statuses") Collection<BookingStatus> statuses,
                                    @Param("today") LocalDate today);

    /** จำนวน booking ที่ทับช่วง [start, end): start_date < end AND end_date > start */
    @Query("select count(b) from Booking b where b.car.id = :carId and b.status in :statuses "
            + "and b.startDate < :end and b.endDate > :start")
    long countOverlapping(@Param("carId") Long carId,
                          @Param("statuses") Collection<BookingStatus> statuses,
                          @Param("start") LocalDate start, @Param("end") LocalDate end);

    @EntityGraph(attributePaths = {"car", "user"})
    List<Booking> findByUserIdOrderByCreatedAtDesc(Long userId);

    @EntityGraph(attributePaths = {"car", "user"})
    Page<Booking> findAllBy(Pageable pageable);

    @EntityGraph(attributePaths = {"car", "user"})
    Page<Booking> findByStatus(BookingStatus status, Pageable pageable);

    long countByStatus(BookingStatus status);

    /** การจองที่ยังไม่จบ (กินวันของรถ) ของรถกลุ่มหนึ่งที่ทับช่วง [from, to] — ใช้กับตารางรถ */
    @EntityGraph(attributePaths = {"car", "user"})
    @Query("select b from Booking b where b.car.id in :carIds and b.status in :statuses "
            + "and b.startDate <= :to and b.endDate >= :from order by b.startDate")
    List<Booking> findInWindow(@Param("carIds") Collection<Long> carIds,
                               @Param("statuses") Collection<BookingStatus> statuses,
                               @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** [carId, startDate, endDate] ของการจองที่ยังไม่จบทุกคันที่ทับช่วง [from, to] — ใช้นับรถว่างรายวัน */
    @Query("select b.car.id, b.startDate, b.endDate from Booking b where b.status in :statuses "
            + "and b.startDate <= :to and b.endDate >= :from")
    List<Object[]> findSpansInWindow(@Param("statuses") Collection<BookingStatus> statuses,
                                     @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** งานรับรถ: CONFIRMED ที่ถึงวันรับแล้ว (หรือเลยกำหนด) */
    @EntityGraph(attributePaths = {"car", "user"})
    Page<Booking> findByStatusAndStartDateLessThanEqual(BookingStatus status, LocalDate date, Pageable pageable);

    /** งานคืนรถ: ACTIVE ที่ครบกำหนดคืนภายในวันที่ระบุ */
    @EntityGraph(attributePaths = {"car", "user"})
    Page<Booking> findByStatusAndEndDateLessThanEqual(BookingStatus status, LocalDate date, Pageable pageable);

    /** [เดือน, รายได้รวม, จำนวน booking] ของ booking สถานะที่ระบุ จัดเดือนตามวันคืนรถ */
    @Query("select month(b.endDate), sum(b.totalPrice), count(b) from Booking b "
            + "where b.status = :status and year(b.endDate) = :year group by month(b.endDate)")
    List<Object[]> revenueByMonth(@Param("status") BookingStatus status, @Param("year") int year);

    /** [carId, brand, model, จำนวน booking] เรียงจากมากไปน้อย (ไม่นับสถานะที่ระบุ) */
    @Query("select c.id, c.brand, c.model, count(b) from Booking b join b.car c where b.status <> :excluded "
            + "group by c.id, c.brand, c.model order by count(b) desc, c.id")
    List<Object[]> popularCars(@Param("excluded") BookingStatus excluded, Pageable pageable);
}
