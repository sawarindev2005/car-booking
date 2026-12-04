package com.example.carbooking;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@AutoConfigureMockMvc
class AuthIntegrationTest extends IntegrationTestBase {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    private String json(String email, String password) {
        return "{\"name\":\"ทดสอบ\",\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"phone\":\"0812345678\"}";
    }

    private String loginToken(String email, String password) throws Exception {
        String body = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        JsonNode n = mapper.readTree(body);
        return n.get("token").asText();
    }

    @Test
    void register_success_returnsTokenAndUserRole_withoutPassword() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json("New.User@Example.com", "password123")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token", not(emptyString())))
                .andExpect(jsonPath("$.user.email").value("new.user@example.com"))  // เก็บเป็นตัวพิมพ์เล็ก
                .andExpect(jsonPath("$.user.role").value("USER"))
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andExpect(jsonPath("$.user.password").doesNotExist());
    }

    @Test
    void register_cannotSelfAssignAdminRole() throws Exception {
        String body = "{\"name\":\"x\",\"email\":\"sneaky@example.com\",\"password\":\"password123\",\"role\":\"ADMIN\"}";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("USER"));
    }

    @Test
    void register_duplicateEmail_returns409() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json("dup@example.com", "password123"))).andExpect(status().isCreated());
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json("DUP@example.com", "password123")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void register_invalidInput_returns400WithFieldErrors() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\",\"email\":\"not-an-email\",\"password\":\"123\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists())
                .andExpect(jsonPath("$.fieldErrors.name").exists());
    }

    @Test
    void login_seedUsers_succeed() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@carbooking.com\",\"password\":\"Admin@1234\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.role").value("ADMIN"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"user1@example.com\",\"password\":\"User@1234\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.role").value("USER"));
    }

    @Test
    void login_wrongPasswordOrUnknownEmail_returns401WithSameMessage() throws Exception {
        String msg = "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"user1@example.com\",\"password\":\"wrong-password\"}"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").value(msg));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody@example.com\",\"password\":\"whatever123\"}"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").value(msg));
    }

    @Test
    void protectedEndpoint_withoutToken_returns401Json() throws Exception {
        mvc.perform(get("/api/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void protectedEndpoint_withGarbageOrTamperedToken_returns401() throws Exception {
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer garbage.token.value"))
                .andExpect(status().isUnauthorized());
        String token = loginToken("user1@example.com", "User@1234");
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token + "x"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void me_withValidToken_returnsProfile_andCanUpdate() throws Exception {
        String token = loginToken("user2@example.com", "User@1234");
        mvc.perform(get("/api/users/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.email").value("user2@example.com"));
        mvc.perform(put("/api/users/me").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"ชื่อใหม่\",\"phone\":\"0899999999\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("ชื่อใหม่"));

        // คืนค่าเดิม — ข้อมูล seed ถูกใช้ร่วมกันระหว่าง test class ห้ามทิ้งการเปลี่ยนแปลงไว้
        mvc.perform(put("/api/users/me").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"สมหญิง รักดี\",\"phone\":\"0822222222\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void adminEndpoints_forbiddenForUser_allowedForAdmin_unauthorizedForAnonymous() throws Exception {
        mvc.perform(get("/api/admin/cars")).andExpect(status().isUnauthorized());

        String userToken = loginToken("user1@example.com", "User@1234");
        mvc.perform(get("/api/admin/cars").header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));

        String adminToken = loginToken("admin@carbooking.com", "Admin@1234");
        mvc.perform(get("/api/admin/cars").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }

    @Test
    void publicCarEndpoints_noTokenNeeded() throws Exception {
        mvc.perform(get("/api/cars")).andExpect(status().isOk());
        mvc.perform(get("/api/cars/1")).andExpect(status().isOk());
    }
}
