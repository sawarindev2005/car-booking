package com.example.carbooking.repository;

import com.example.carbooking.entity.Booking;
import com.example.carbooking.entity.BookingStatus;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    boolean existsByCarId(Long carId);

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

    /** [เดือน, รายได้รวม, จำนวน booking] ของ booking สถานะที่ระบุ จัดเดือนตามวันคืนรถ */
    @Query("select month(b.endDate), sum(b.totalPrice), count(b) from Booking b "
            + "where b.status = :status and year(b.endDate) = :year group by month(b.endDate)")
    List<Object[]> revenueByMonth(@Param("status") BookingStatus status, @Param("year") int year);

    /** [carId, brand, model, จำนวน booking] เรียงจากมากไปน้อย (ไม่นับสถานะที่ระบุ) */
    @Query("select c.id, c.brand, c.model, count(b) from Booking b join b.car c where b.status <> :excluded "
            + "group by c.id, c.brand, c.model order by count(b) desc, c.id")
    List<Object[]> popularCars(@Param("excluded") BookingStatus excluded, Pageable pageable);
}
