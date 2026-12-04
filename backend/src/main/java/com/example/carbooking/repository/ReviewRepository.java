package com.example.carbooking.repository;

import com.example.carbooking.entity.Review;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReviewRepository extends JpaRepository<Review, Long> {
    boolean existsByBookingId(Long bookingId);

    @EntityGraph(attributePaths = {"user"})
    List<Review> findByCarIdOrderByCreatedAtDescIdDesc(Long carId, Pageable pageable);

    /** คะแนนเฉลี่ย + จำนวนรีวิว ของหลายคันในครั้งเดียว (กัน N+1) */
    interface RatingSummary {
        Long getCarId();
        Double getAvg();
        Long getCnt();
    }

    @Query("select r.car.id as carId, avg(r.rating) as avg, count(r) as cnt from Review r "
            + "where r.car.id in :ids group by r.car.id")
    List<RatingSummary> summarize(@Param("ids") Collection<Long> carIds);

    @Query("select r.booking.id from Review r where r.booking.id in :ids")
    List<Long> findReviewedBookingIds(@Param("ids") Collection<Long> bookingIds);
}
