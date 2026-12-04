package com.example.carbooking.repository;

import com.example.carbooking.entity.Payment;
import com.example.carbooking.entity.PaymentStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    Optional<Payment> findFirstByBookingIdOrderByIdDesc(Long bookingId);

    List<Payment> findByBookingIdInOrderByIdAsc(Collection<Long> bookingIds);

    @EntityGraph(attributePaths = {"booking", "booking.car", "booking.user"})
    Page<Payment> findAllBy(Pageable pageable);

    @EntityGraph(attributePaths = {"booking", "booking.car", "booking.user"})
    Page<Payment> findByStatus(PaymentStatus status, Pageable pageable);
}
