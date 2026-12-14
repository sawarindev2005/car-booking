package com.example.carbooking.repository;

import com.example.carbooking.entity.Car;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

// JpaRepository ให้ findById/save/delete ฯลฯ ฟรี, JpaSpecificationExecutor ไว้ทำ filter แบบ dynamic
public interface CarRepository extends JpaRepository<Car, Long>, JpaSpecificationExecutor<Car> {
    boolean existsByPlateNumber(String plateNumber);
    boolean existsByPlateNumberAndIdNot(String plateNumber, Long id);

    /** SELECT ... FOR UPDATE — ล็อกแถวรถ ให้คนที่จองรถคันเดียวกันพร้อมกันต้องต่อคิว (กัน race condition) */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Car c where c.id = :id")
    Optional<Car> findByIdForUpdate(@Param("id") Long id);

    /** จำนวนรถที่ยังไม่มีรูป (แสดงใน "รถที่ควรดู" บนภาพรวม) */
    @Query("select count(c) from Car c where c.images is empty")
    long countWithoutImages();
}
