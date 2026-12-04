package com.example.carbooking.service;

import com.example.carbooking.dto.PageResponse;
import com.example.carbooking.dto.PaymentResponse;
import com.example.carbooking.entity.*;
import com.example.carbooking.exception.*;
import com.example.carbooking.repository.BookingRepository;
import com.example.carbooking.repository.PaymentRepository;
import com.example.carbooking.security.AuthUser;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class PaymentService {
    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final BookingService bookingService;
    private final FileStorageService storage;

    public PaymentService(PaymentRepository paymentRepository, BookingRepository bookingRepository,
                          BookingService bookingService, FileStorageService storage) {
        this.paymentRepository = paymentRepository;
        this.bookingRepository = bookingRepository;
        this.bookingService = bookingService;
        this.storage = storage;
    }

    /** ลูกค้าอัปโหลดสลิปของการจองตัวเอง (ได้เฉพาะการจองที่ยังรอยืนยัน และไม่มีสลิปที่รอตรวจอยู่) */
    @Transactional
    public PaymentResponse uploadSlip(Long userId, Long bookingId, MultipartFile slip) {
        Booking b = bookingRepository.findById(bookingId)
                .filter(x -> x.getUser().getId().equals(userId))
                .orElseThrow(() -> new NotFoundException("ไม่พบการจอง"));
        if (b.getStatus() != BookingStatus.PENDING) {
            throw new ConflictException("อัปโหลดสลิปได้เฉพาะการจองที่อยู่ในสถานะรอยืนยัน");
        }
        var latest = paymentRepository.findFirstByBookingIdOrderByIdDesc(bookingId);
        if (latest.isPresent() && latest.get().getStatus() == PaymentStatus.WAITING) {
            throw new ConflictException("มีสลิปที่กำลังรอตรวจสอบอยู่แล้ว");
        }
        String path = storage.store(slip, "slips");   // ตรวจชนิด/ขนาดไฟล์ในนี้
        Payment p = new Payment();
        p.setBooking(b);
        p.setAmount(b.getTotalPrice());   // ยอดที่ต้องโอน = ราคารวมของ booking (ไม่รับจาก client)
        p.setSlipUrl(path);
        p.setStatus(PaymentStatus.WAITING);
        return PaymentResponse.from(paymentRepository.save(p));
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentResponse> adminList(PaymentStatus status, int page, int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by("createdAt").descending().and(Sort.by("id").descending()));
        var result = status == null ? paymentRepository.findAllBy(pageable) : paymentRepository.findByStatus(status, pageable);
        return PageResponse.from(result, PaymentResponse::from);
    }

    /** อนุมัติสลิป → booking เปลี่ยนเป็น CONFIRMED อัตโนมัติ (ผ่านจุดเปลี่ยนสถานะเดียวกับที่อื่น จึงส่งอีเมลด้วย) */
    @Transactional
    public PaymentResponse approve(Long paymentId) {
        Payment p = findWaiting(paymentId);
        Booking b = p.getBooking();
        if (b.getStatus() != BookingStatus.PENDING) {
            throw new ConflictException("การจองนี้ไม่ได้อยู่ในสถานะรอยืนยันแล้ว อนุมัติสลิปไม่ได้");
        }
        p.setStatus(PaymentStatus.APPROVED);
        bookingService.applyStatus(b, BookingStatus.CONFIRMED);
        return PaymentResponse.from(p);
    }

    @Transactional
    public PaymentResponse reject(Long paymentId) {
        Payment p = findWaiting(paymentId);
        p.setStatus(PaymentStatus.REJECTED);   // ลูกค้าอัปโหลดสลิปใหม่ได้
        return PaymentResponse.from(p);
    }

    public record SlipFile(Resource resource, String contentType) {}

    /** ดูสลิป: เจ้าของการจองหรือ admin เท่านั้น */
    @Transactional(readOnly = true)
    public SlipFile getSlip(Long paymentId, AuthUser viewer) {
        Payment p = paymentRepository.findById(paymentId).orElseThrow(() -> new NotFoundException("ไม่พบสลิป"));
        boolean owner = p.getBooking().getUser().getId().equals(viewer.id());
        if (!owner && viewer.role() != Role.ADMIN) throw new NotFoundException("ไม่พบสลิป");
        if (p.getSlipUrl() == null) throw new NotFoundException("ไม่พบสลิป");
        Path file = storage.resolve(p.getSlipUrl());
        if (!Files.exists(file)) throw new NotFoundException("ไม่พบไฟล์สลิป");
        return new SlipFile(new FileSystemResource(file), FileStorageService.contentTypeOf(p.getSlipUrl()));
    }

    private Payment findWaiting(Long id) {
        Payment p = paymentRepository.findById(id).orElseThrow(() -> new NotFoundException("ไม่พบรายการชำระเงิน"));
        if (p.getStatus() != PaymentStatus.WAITING) {
            throw new ConflictException("รายการนี้ถูกตรวจสอบไปแล้ว (" + p.getStatus() + ")");
        }
        return p;
    }
}
