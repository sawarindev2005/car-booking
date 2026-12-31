package com.example.carbooking.repository;

import com.example.carbooking.entity.*;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.springframework.data.jpa.domain.Specification;

// ตัวสร้างเงื่อนไข WHERE แบบต่อกันได้ (คล้ายการต่อ query ใน knex/sequelize)
public final class CarSpecifications {
    private CarSpecifications() {}

    public static Specification<Car> hasStatus(CarStatus status) {
        return (root, q, cb) -> cb.equal(root.get("status"), status);
    }

    public static Specification<Car> hasType(CarType type) {
        return (root, q, cb) -> cb.equal(root.get("type"), type);
    }

    public static Specification<Car> priceAtLeast(BigDecimal min) {
        return (root, q, cb) -> cb.greaterThanOrEqualTo(root.get("pricePerDay"), min);
    }

    public static Specification<Car> priceAtMost(BigDecimal max) {
        return (root, q, cb) -> cb.lessThanOrEqualTo(root.get("pricePerDay"), max);
    }

    public static Specification<Car> seatsAtLeast(int seats) {
        return (root, q, cb) -> cb.greaterThanOrEqualTo(root.get("seats"), seats);
    }

    /** เฉพาะรถที่มีรูปอย่างน้อยหนึ่งรูป (หน้าแรกใช้ เพราะเน้นรูปรถ) */
    public static Specification<Car> hasPhoto() {
        return (root, q, cb) -> cb.isNotEmpty(root.get("images"));
    }

    public static Specification<Car> keyword(String kw) {
        String like = "%" + kw.toLowerCase() + "%";
        return (root, q, cb) -> cb.or(
                cb.like(cb.lower(root.get("brand")), like),
                cb.like(cb.lower(root.get("model")), like),
                cb.like(cb.lower(root.get("plateNumber")), like));
    }

    /** เฉพาะรถที่ไม่มี booking (PENDING/CONFIRMED/ACTIVE) ทับช่วง start-end: start_date < end AND end_date > start */
    public static Specification<Car> availableBetween(LocalDate start, LocalDate end) {
        return (root, query, cb) -> {
            Subquery<Long> sq = query.subquery(Long.class);
            Root<Booking> b = sq.from(Booking.class);
            sq.select(b.get("id")).where(
                    cb.equal(b.get("car").get("id"), root.get("id")),
                    b.get("status").in(BookingStatus.BLOCKING),
                    cb.lessThan(b.get("startDate"), end),
                    cb.greaterThan(b.get("endDate"), start));
            return cb.not(cb.exists(sq));
        };
    }

    /**
     * รถว่างในวัน day: ไม่ได้ซ่อม และไม่มี booking ที่ครอบวันนั้น (start_date <= day < end_date)
     * วันคืนรถถือว่าว่าง เพราะรับจองต่อในวันเดียวกันได้ (ตรงกับกติกา countOverlapping)
     */
    public static Specification<Car> freeOn(LocalDate day) {
        return (root, query, cb) -> {
            Subquery<Long> sq = query.subquery(Long.class);
            Root<Booking> b = sq.from(Booking.class);
            sq.select(b.get("id")).where(
                    cb.equal(b.get("car").get("id"), root.get("id")),
                    b.get("status").in(BookingStatus.BLOCKING),
                    cb.lessThanOrEqualTo(b.get("startDate"), day),
                    cb.greaterThan(b.get("endDate"), day));
            return cb.and(cb.notEqual(root.get("status"), CarStatus.MAINTENANCE), cb.not(cb.exists(sq)));
        };
    }

    /** รถที่มีการจองในช่วง [from, to] และไม่ได้ซ่อมบำรุง */
    public static Specification<Car> bookedBetween(LocalDate from, LocalDate to) {
        return (root, query, cb) -> {
            Subquery<Long> sq = query.subquery(Long.class);
            Root<Booking> b = sq.from(Booking.class);
            sq.select(b.get("id")).where(
                    cb.equal(b.get("car").get("id"), root.get("id")),
                    b.get("status").in(BookingStatus.BLOCKING),
                    cb.lessThanOrEqualTo(b.get("startDate"), to),
                    cb.greaterThanOrEqualTo(b.get("endDate"), from));
            return cb.and(cb.notEqual(root.get("status"), CarStatus.MAINTENANCE), cb.exists(sq));
        };
    }

    /** รถที่ไม่ได้ซ่อมและไม่มีการจองเลยในช่วง [from, to] (ไม่มีคนจอง) */
    public static Specification<Car> idleBetween(LocalDate from, LocalDate to) {
        return (root, query, cb) -> {
            Subquery<Long> sq = query.subquery(Long.class);
            Root<Booking> b = sq.from(Booking.class);
            sq.select(b.get("id")).where(
                    cb.equal(b.get("car").get("id"), root.get("id")),
                    b.get("status").in(BookingStatus.BLOCKING),
                    cb.lessThanOrEqualTo(b.get("startDate"), to),
                    cb.greaterThanOrEqualTo(b.get("endDate"), from));
            return cb.and(cb.notEqual(root.get("status"), CarStatus.MAINTENANCE), cb.not(cb.exists(sq)));
        };
    }

    /** รถที่ "มีงาน" ในช่วง [from, to] = มี booking (PENDING/CONFIRMED/ACTIVE) ทับช่วงนั้น หรืออยู่ระหว่างซ่อมบำรุง */
    public static Specification<Car> busyBetween(LocalDate from, LocalDate to) {
        return (root, query, cb) -> {
            Subquery<Long> sq = query.subquery(Long.class);
            Root<Booking> b = sq.from(Booking.class);
            sq.select(b.get("id")).where(
                    cb.equal(b.get("car").get("id"), root.get("id")),
                    b.get("status").in(BookingStatus.BLOCKING),
                    cb.lessThanOrEqualTo(b.get("startDate"), to),
                    cb.greaterThanOrEqualTo(b.get("endDate"), from));
            return cb.or(cb.exists(sq), cb.equal(root.get("status"), CarStatus.MAINTENANCE));
        };
    }
}
