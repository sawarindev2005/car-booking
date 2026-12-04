package com.example.carbooking.service;

import com.example.carbooking.dto.BookingEmailEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * ส่งอีเมลแจ้งผู้จอง — ทำงาน 2 ชั้น:
 * 1) @TransactionalEventListener(AFTER_COMMIT): ส่งเฉพาะเมื่อ booking บันทึกสำเร็จแล้วจริง (ถ้า rollback จะไม่ส่ง)
 * 2) @Async: ส่งเบื้องหลัง ผู้ใช้ไม่ต้องรอ และถ้าส่งไม่สำเร็จก็แค่บันทึก log ไม่ทำให้การจองล้ม
 * ตอน dev อีเมลทั้งหมดเข้า MailHog: http://localhost:8025
 */
@Service
public class EmailService {
    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;
    private final String from;

    public EmailService(JavaMailSender mailSender, @Value("${app.mail.from}") String from) {
        this.mailSender = mailSender;
        this.from = from;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onBookingEvent(BookingEmailEvent e) {
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(from);
            msg.setTo(e.to());
            msg.setSubject(subject(e));
            msg.setText(body(e));
            mailSender.send(msg);
        } catch (Exception ex) {
            log.error("ส่งอีเมล {} ของการจอง #{} ไม่สำเร็จ", e.type(), e.bookingId(), ex);
        }
    }

    private String subject(BookingEmailEvent e) {
        return switch (e.type()) {
            case CREATED -> "ได้รับการจองของคุณแล้ว (#" + e.bookingId() + ")";
            case CONFIRMED -> "การจองของคุณได้รับการยืนยันแล้ว (#" + e.bookingId() + ")";
            case CANCELLED -> "การจองของคุณถูกยกเลิก (#" + e.bookingId() + ")";
        };
    }

    private String body(BookingEmailEvent e) {
        String headline = switch (e.type()) {
            case CREATED -> "เราได้รับการจองของคุณแล้ว สถานะ: รอยืนยัน\nโอนเงินและอัปโหลดสลิปที่หน้า \"การจองของฉัน\" เพื่อให้ผู้ดูแลระบบยืนยัน";
            case CONFIRMED -> "การจองของคุณได้รับการยืนยันแล้ว พบกันในวันรับรถ";
            case CANCELLED -> "การจองของคุณถูกยกเลิกแล้ว";
        };
        return "สวัสดีคุณ " + e.userName() + "\n\n" + headline + "\n\n"
                + "เลขที่การจอง: #" + e.bookingId() + "\n"
                + "รถ: " + e.carName() + "\n"
                + "วันรับรถ: " + e.startDate() + "\n"
                + "วันคืนรถ: " + e.endDate() + "\n"
                + "ราคารวม: " + e.totalPrice().toPlainString() + " บาท\n";
    }
}
