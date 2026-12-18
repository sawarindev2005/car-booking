package com.example.carbooking;

import static org.junit.jupiter.api.Assertions.*;

import com.example.carbooking.repository.CarRepository;
import com.example.carbooking.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * profile prod บนฐานข้อมูลใหม่: ต้องได้แค่ schema ไม่มีบัญชีตัวอย่าง
 * (ถ้ามี แอดมินรหัส Admin@1234 ที่อยู่ใน README จะใช้ล็อกอินบน production ได้)
 * ใช้ MySQL container แยกจาก test อื่น เพราะ test อื่นต้องการข้อมูลตัวอย่าง
 */
@SpringBootTest
@ActiveProfiles("prod")
@Testcontainers
class ProdProfileSeedTest {

    @Container
    @ServiceConnection
    static final MySQLContainer<?> PROD_DB = new MySQLContainer<>("mysql:8.0").withDatabaseName("carbooking_prod_test");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        r.add("app.jwt.secret", () -> "test-secret-test-secret-test-secret-1234");
        r.add("app.upload.dir", () -> System.getProperty("java.io.tmpdir") + "/carbooking-prod-test");
    }

    @MockitoBean JavaMailSender mailSender;
    @Autowired UserRepository userRepository;
    @Autowired CarRepository carRepository;

    @Test
    void prodProfile_createsSchemaOnly_withoutDemoAccounts() {
        assertEquals(0, userRepository.count());
        assertTrue(userRepository.findByEmail("admin@carbooking.com").isEmpty());
        assertEquals(0, carRepository.count());
    }
}
