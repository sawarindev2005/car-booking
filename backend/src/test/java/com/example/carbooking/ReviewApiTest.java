package com.example.carbooking;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

class ReviewApiTest extends ApiTestBase {

    private ResultActions review(String token, long bookingId, String json) throws Exception {
        return mvc.perform(post("/api/bookings/" + bookingId + "/review").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private long completedBooking(String token, long carId, int offset) throws Exception {
        long b = createBooking(token, carId, offset, 2);
        adminStatus(b, "CONFIRMED", 200);
        adminStatus(b, "ACTIVE", 200);
        adminStatus(b, "COMPLETED", 200);
        return b;
    }

    @Test
    void review_onlyAfterCompleted() throws Exception {
        long b = createBooking(user1, 1, 10, 2);
        review(user1, b, "{\"rating\":5}").andExpect(status().isConflict());   // PENDING
        adminStatus(b, "CONFIRMED", 200);
        review(user1, b, "{\"rating\":5}").andExpect(status().isConflict());
        adminStatus(b, "ACTIVE", 200);
        review(user1, b, "{\"rating\":5}").andExpect(status().isConflict());
        adminStatus(b, "COMPLETED", 200);
        review(user1, b, "{\"rating\":5,\"comment\":\"ดีมาก\"}").andExpect(status().isCreated())
                .andExpect(jsonPath("$.rating").value(5)).andExpect(jsonPath("$.comment").value("ดีมาก"));
    }

    @Test
    void review_cancelledBookingCannotBeReviewed() throws Exception {
        long b = createBooking(user1, 1, 10, 2);
        mvc.perform(patch("/api/bookings/" + b + "/cancel").header("Authorization", user1));
        review(user1, b, "{\"rating\":1}").andExpect(status().isConflict());
    }

    @Test
    void review_onceOnly_ownBookingOnly_validRatingOnly() throws Exception {
        long b = completedBooking(user1, 1, 10);
        review(user2, b, "{\"rating\":4}").andExpect(status().isNotFound());   // ของคนอื่น
        review(user1, b, "{\"rating\":0}").andExpect(status().isBadRequest());
        review(user1, b, "{\"rating\":6}").andExpect(status().isBadRequest());
        review(user1, b, "{}").andExpect(status().isBadRequest());
        review(user1, b, "{\"rating\":3.5}").andExpect(status().is4xxClientError());
        review(user1, b, "{\"rating\":4,\"comment\":\"" + "x".repeat(1001) + "\"}").andExpect(status().isBadRequest());
        review(user1, b, "{\"rating\":4}").andExpect(status().isCreated());
        review(user1, b, "{\"rating\":5}").andExpect(status().isConflict());   // ซ้ำไม่ได้
        mvc.perform(post("/api/bookings/" + b + "/review").contentType(MediaType.APPLICATION_JSON).content("{\"rating\":4}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void carReviews_publicWithAverage_andShownOnCarAndBooking() throws Exception {
        long b1 = completedBooking(user1, 3, 10);
        long b2 = completedBooking(user2, 3, 20);
        review(user1, b1, "{\"rating\":5,\"comment\":\"ประทับใจ\"}").andExpect(status().isCreated());
        review(user2, b2, "{\"rating\":4}").andExpect(status().isCreated());

        mvc.perform(get("/api/cars/3/reviews"))   // ไม่ต้อง login
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageRating").value(4.5))
                .andExpect(jsonPath("$.reviewCount").value(2))
                .andExpect(jsonPath("$.reviews", hasSize(2)))
                .andExpect(jsonPath("$.reviews[0].reviewerName").value("สมหญิง"))   // แสดงเฉพาะชื่อแรก
                .andExpect(jsonPath("$.reviews[0].userEmail").doesNotExist());

        mvc.perform(get("/api/cars/3")).andExpect(jsonPath("$.averageRating").value(4.5)).andExpect(jsonPath("$.reviewCount").value(2));
        mvc.perform(get("/api/cars?size=50")).andExpect(jsonPath("$.content[?(@.id==3)].averageRating", contains(4.5)))
                .andExpect(jsonPath("$.content[?(@.id==1)].reviewCount", contains(0)));
        mvc.perform(get("/api/cars/1/reviews")).andExpect(jsonPath("$.averageRating").doesNotExist())
                .andExpect(jsonPath("$.reviews", hasSize(0)));
        mvc.perform(get("/api/cars/99999/reviews")).andExpect(status().isNotFound());

        mvc.perform(get("/api/bookings/my").header("Authorization", user1)).andExpect(jsonPath("$[0].reviewed").value(true));
    }
}
