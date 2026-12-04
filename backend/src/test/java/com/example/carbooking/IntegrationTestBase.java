package com.example.carbooking;

import com.example.carbooking.repository.BookingRepository;
import com.example.carbooking.repository.PaymentRepository;
import com.example.carbooking.repository.ReviewRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Testcontainers;

// ฐานสำหรับ integration test: สตาร์ท MySQL 8 จริงใน Docker (Flyway จะสร้าง schema + seed ให้เอง)
@SpringBootTest
@Testcontainers
public abstract class IntegrationTestBase {

    @ServiceConnection
    static final MySQLContainer<?> MYSQL = new MySQLContainer<>("mysql:8.0")
            .withDatabaseName("carbooking_test");

    static final Path UPLOAD_DIR;

    static {
        MYSQL.start();   // ใช้ container เดียวร่วมกันทุก test class (เร็วกว่า)
        try {
            UPLOAD_DIR = Files.createTempDirectory("carbooking-test-uploads");
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("app.jwt.secret", () -> "test-secret-test-secret-test-secret-1234");
        r.add("app.upload.dir", UPLOAD_DIR::toString);   // เก็บไฟล์อัปโหลดของ test ไว้ในโฟลเดอร์ชั่วคราว
    }

    // ไม่ส่งอีเมลจริงใน test — จำลองด้วย mock (และตรวจได้ว่ามีการส่งเมลอะไรบ้าง)
    @MockitoBean
    protected JavaMailSender mailSender;

    @Autowired BookingRepository baseBookingRepository;
    @Autowired PaymentRepository basePaymentRepository;
    @Autowired ReviewRepository baseReviewRepository;

    // ล้างข้อมูลที่ผูกกับ booking ก่อนทุก test (ลำดับสำคัญ: ลูกก่อนแม่ เพราะมี foreign key)
    @BeforeEach
    void cleanBookingData() {
        baseReviewRepository.deleteAll();
        basePaymentRepository.deleteAll();
        baseBookingRepository.deleteAll();
    }
}
