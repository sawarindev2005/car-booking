package com.example.carbooking.repository;

import com.example.carbooking.entity.*;
import jakarta.persistence.criteria.*;
import java.time.LocalDate;
import org.springframework.data.jpa.domain.Specification;

/** เงื่อนไขค้นหาการจองฝั่งแอดมิน (ต่อกันได้เหมือน CarSpecifications) */
public final class BookingSpecifications {
    private BookingSpecifications() {}

    /** งานที่ต้องจัดการ: SLIP = สลิปรอตรวจ, PICKUP = ถึงวันส่งมอบ, RETURN = ครบกำหนดคืนภายในพรุ่งนี้ */
    public enum Task { NEEDS_ACTION, SLIP, PICKUP, RETURN }

    /** สถานะสลิปล่าสุดของการจอง; NONE = ยังไม่เคยส่งสลิป */
    public enum SlipFilter { WAITING, APPROVED, REJECTED, NONE }

    public static Specification<Booking> all() {
        return (root, q, cb) -> cb.conjunction();
    }

    public static Specification<Booking> hasStatus(BookingStatus status) {
        return (root, q, cb) -> cb.equal(root.get("status"), status);
    }

    public static Specification<Booking> carType(CarType type) {
        return (root, q, cb) -> cb.equal(root.get("car").get("type"), type);
    }

    public static Specification<Booking> startBetween(LocalDate from, LocalDate to) {
        return (root, q, cb) -> {
            Predicate p = cb.conjunction();
            if (from != null) p = cb.and(p, cb.greaterThanOrEqualTo(root.get("startDate"), from));
            if (to != null) p = cb.and(p, cb.lessThanOrEqualTo(root.get("startDate"), to));
            return p;
        };
    }

    /** ค้นจากเลขที่จอง (#123 หรือ 123), ชื่อ/อีเมลลูกค้า, ยี่ห้อ/รุ่น/ทะเบียนรถ */
    public static Specification<Booking> keyword(String raw) {
        String kw = raw.trim().toLowerCase();
        String like = "%" + kw + "%";
        return (root, q, cb) -> {
            Path<Car> car = root.get("car");
            Path<User> user = root.get("user");
            Predicate text = cb.or(
                    cb.like(cb.lower(user.<String>get("name")), like),
                    cb.like(cb.lower(user.<String>get("email")), like),
                    cb.like(cb.lower(car.<String>get("plateNumber")), like),
                    cb.like(cb.lower(cb.concat(cb.concat(car.<String>get("brand"), " "), car.<String>get("model"))), like));
            String digits = kw.startsWith("#") ? kw.substring(1) : kw;
            if (!digits.isEmpty() && digits.length() <= 18 && digits.chars().allMatch(Character::isDigit)) {
                return cb.or(cb.equal(root.get("id"), Long.parseLong(digits)), text);
            }
            return text;
        };
    }

    public static Specification<Booking> task(Task task, LocalDate today) {
        return switch (task) {
            case SLIP -> (root, q, cb) -> slipWaiting(root, q, cb);
            case PICKUP -> (root, q, cb) -> pickup(root, cb, today);
            case RETURN -> (root, q, cb) -> dueReturn(root, cb, today);
            case NEEDS_ACTION -> (root, q, cb) -> cb.or(slipWaiting(root, q, cb), pickup(root, cb, today),
                    dueReturn(root, cb, today));
        };
    }

    /** กรองตามสถานะสลิป "ล่าสุด" ของการจอง */
    public static Specification<Booking> slip(SlipFilter filter) {
        return (root, q, cb) -> {
            if (filter == SlipFilter.NONE) {
                Subquery<Long> any = q.subquery(Long.class);
                Root<Payment> p = any.from(Payment.class);
                any.select(p.get("id")).where(cb.equal(p.get("booking"), root));
                return cb.not(cb.exists(any));
            }
            return latestSlipIs(root, q, cb, PaymentStatus.valueOf(filter.name()));
        };
    }

    // ---------- helper ----------

    private static Predicate slipWaiting(Root<Booking> root, CriteriaQuery<?> q, CriteriaBuilder cb) {
        return cb.and(cb.equal(root.get("status"), BookingStatus.PENDING),
                latestSlipIs(root, q, cb, PaymentStatus.WAITING));
    }

    private static Predicate pickup(Root<Booking> root, CriteriaBuilder cb, LocalDate today) {
        return cb.and(cb.equal(root.get("status"), BookingStatus.CONFIRMED),
                cb.lessThanOrEqualTo(root.get("startDate"), today));
    }

    private static Predicate dueReturn(Root<Booking> root, CriteriaBuilder cb, LocalDate today) {
        return cb.and(cb.equal(root.get("status"), BookingStatus.ACTIVE),
                cb.lessThanOrEqualTo(root.get("endDate"), today.plusDays(1)));
    }

    /** มีสลิปสถานะนี้ และไม่มีสลิปที่ใหม่กว่า */
    private static Predicate latestSlipIs(Root<Booking> root, CriteriaQuery<?> q, CriteriaBuilder cb,
                                          PaymentStatus status) {
        Subquery<Long> sq = q.subquery(Long.class);
        Root<Payment> p = sq.from(Payment.class);
        Subquery<Long> newer = q.subquery(Long.class);
        Root<Payment> p2 = newer.from(Payment.class);
        newer.select(p2.get("id")).where(cb.equal(p2.get("booking"), root), cb.greaterThan(p2.get("id"), p.get("id")));
        sq.select(p.get("id")).where(cb.equal(p.get("booking"), root), cb.equal(p.get("status"), status),
                cb.not(cb.exists(newer)));
        return cb.exists(sq);
    }
}
