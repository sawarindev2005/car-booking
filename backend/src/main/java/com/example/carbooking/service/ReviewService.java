package com.example.carbooking.service;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.*;
import com.example.carbooking.exception.*;
import com.example.carbooking.repository.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewService {
    private final ReviewRepository reviewRepository;
    private final BookingRepository bookingRepository;
    private final CarRepository carRepository;

    public ReviewService(ReviewRepository reviewRepository, BookingRepository bookingRepository,
                         CarRepository carRepository) {
        this.reviewRepository = reviewRepository;
        this.bookingRepository = bookingRepository;
        this.carRepository = carRepository;
    }

    /** รีวิวได้เฉพาะ booking ของตัวเองที่ COMPLETED และรีวิวได้ครั้งเดียวต่อ booking */
    @Transactional
    public ReviewResponse create(Long userId, Long bookingId, ReviewRequest req) {
        Booking b = bookingRepository.findById(bookingId)
                .filter(x -> x.getUser().getId().equals(userId))
                .orElseThrow(() -> new NotFoundException("ไม่พบการจอง"));
        if (b.getStatus() != BookingStatus.COMPLETED) {
            throw new ConflictException("รีวิวได้หลังจากคืนรถเรียบร้อยแล้วเท่านั้น");
        }
        if (reviewRepository.existsByBookingId(bookingId)) {
            throw new ConflictException("การจองนี้รีวิวไปแล้ว");
        }
        Review r = new Review();
        r.setUser(b.getUser());
        r.setCar(b.getCar());
        r.setBooking(b);
        r.setRating(req.rating());
        r.setComment(req.comment() == null || req.comment().isBlank() ? null : req.comment().trim());
        return ReviewResponse.from(reviewRepository.save(r));
    }

    @Transactional(readOnly = true)
    public CarReviewsResponse listForCar(Long carId) {
        if (!carRepository.existsById(carId)) throw new NotFoundException("ไม่พบรถที่ระบุ");
        var summary = reviewRepository.summarize(List.of(carId));
        Double avg = summary.isEmpty() ? null
                : BigDecimal.valueOf(summary.get(0).getAvg()).setScale(1, RoundingMode.HALF_UP).doubleValue();
        long count = summary.isEmpty() ? 0 : summary.get(0).getCnt();
        var reviews = reviewRepository.findByCarIdOrderByCreatedAtDescIdDesc(carId, PageRequest.of(0, 50)).stream()
                .map(ReviewResponse::from).toList();
        return new CarReviewsResponse(avg, count, reviews);
    }
}
