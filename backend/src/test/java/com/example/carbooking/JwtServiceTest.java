package com.example.carbooking;

import static org.junit.jupiter.api.Assertions.*;

import com.example.carbooking.entity.Role;
import com.example.carbooking.entity.User;
import com.example.carbooking.security.JwtService;
import io.jsonwebtoken.JwtException;
import java.lang.reflect.Field;
import org.junit.jupiter.api.Test;

// unit test ล้วน ๆ ไม่ใช้ Spring/DB
class JwtServiceTest {
    private static final String SECRET = "unit-test-secret-unit-test-secret-1234";

    private User user(long id) throws Exception {
        User u = new User();
        Field f = User.class.getDeclaredField("id");
        f.setAccessible(true);
        f.set(u, id);
        u.setEmail("a@b.com");
        u.setRole(Role.USER);
        return u;
    }

    @Test
    void generateThenParse_returnsSameUserId() throws Exception {
        JwtService s = new JwtService(SECRET, 60);
        assertEquals(42L, s.parseUserId(s.generate(user(42))));
    }

    @Test
    void expiredToken_isRejected() throws Exception {
        JwtService s = new JwtService(SECRET, -1);
        assertThrows(JwtException.class, () -> s.parseUserId(s.generate(user(1))));
    }

    @Test
    void tokenSignedWithOtherSecret_isRejected() throws Exception {
        JwtService other = new JwtService("another-secret-another-secret-another-1", 60);
        JwtService s = new JwtService(SECRET, 60);
        assertThrows(JwtException.class, () -> s.parseUserId(other.generate(user(1))));
    }

    @Test
    void shortSecret_failsFast() {
        assertThrows(IllegalStateException.class, () -> new JwtService("short", 60));
    }
}
