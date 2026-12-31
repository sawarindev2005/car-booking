package com.example.carbooking;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

class CarImageApiTest extends ApiTestBase {
    long carId;

    @BeforeEach
    void createCar() throws Exception {
        String body = "{\"brand\":\"Test\",\"model\":\"Img\",\"year\":2024,\"plateNumber\":\"IMG " + System.nanoTime()
                + "\",\"type\":\"SEDAN\",\"seats\":5,\"transmission\":\"AUTO\",\"fuelType\":\"GASOLINE\",\"pricePerDay\":900}";
        String res = mvc.perform(post("/api/admin/cars").header("Authorization", admin)
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        carId = mapper.readTree(res).get("id").asLong();
    }

    @AfterEach
    void deleteCar() throws Exception {
        mvc.perform(delete("/api/admin/cars/" + carId).header("Authorization", admin));
    }

    private MockMultipartHttpServletRequestBuilder upload(String token, MockMultipartFile... files) {
        MockMultipartHttpServletRequestBuilder b = multipart("/api/admin/cars/" + carId + "/images");
        for (MockMultipartFile f : files) b.file(f);
        return (MockMultipartHttpServletRequestBuilder) b.header("Authorization", token);
    }

    private MockMultipartFile file(String name, String type, byte[] bytes) {
        return new MockMultipartFile("files", name, type, bytes);
    }

    private JsonNode uploadOk(MockMultipartFile... files) throws Exception {
        String res = mvc.perform(upload(admin, files)).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(res);
    }

    @Test
    void upload_multipleImages_firstBecomesPrimary_uuidNames_servedPublicly() throws Exception {
        JsonNode car = uploadOk(file("my photo.JPG", "image/jpeg", jpeg(100)), file("b.png", "image/png", png(100)),
                file("c.webp", "image/webp", webp(100)));
        JsonNode images = car.get("images");
        org.junit.jupiter.api.Assertions.assertEquals(3, images.size());
        org.junit.jupiter.api.Assertions.assertTrue(images.get(0).get("primary").asBoolean());
        org.junit.jupiter.api.Assertions.assertFalse(images.get(1).get("primary").asBoolean());
        org.junit.jupiter.api.Assertions.assertEquals(images.get(0).get("imageUrl").asText(), car.get("primaryImageUrl").asText());

        String url = images.get(0).get("imageUrl").asText();
        org.junit.jupiter.api.Assertions.assertTrue(url.matches("/uploads/cars/[0-9a-f-]{36}\\.jpg"), url);   // ชื่อเดิมไม่หลงเหลือ
        org.junit.jupiter.api.Assertions.assertTrue(images.get(1).get("imageUrl").asText().endsWith(".png"));
        org.junit.jupiter.api.Assertions.assertTrue(images.get(2).get("imageUrl").asText().endsWith(".webp"));

        // เปิดดูรูปได้โดยไม่ต้อง login
        mvc.perform(get(url)).andExpect(status().isOk());
    }

    @Test
    void carList_withPhoto_showsOnlyCarsThatHaveImages() throws Exception {
        String idPath = "$.content[?(@.id == " + carId + ")]";
        mvc.perform(get("/api/cars?size=50")).andExpect(jsonPath(idPath).isNotEmpty());
        mvc.perform(get("/api/cars?size=50&withPhoto=true")).andExpect(status().isOk()).andExpect(jsonPath(idPath).isEmpty());

        uploadOk(file("a.jpg", "image/jpeg", jpeg(100)), file("b.png", "image/png", png(100)));
        // สองรูปต้องไม่ทำให้รถซ้ำสองแถว
        mvc.perform(get("/api/cars?size=50&withPhoto=true")).andExpect(jsonPath(idPath, org.hamcrest.Matchers.hasSize(1)));
    }

    @Test
    void upload_rejectsNonImages_evenIfNamedJpg() throws Exception {
        mvc.perform(upload(admin, file("evil.jpg", "image/jpeg", "<script>alert(1)</script>".getBytes())))
                .andExpect(status().isBadRequest());
        mvc.perform(upload(admin, file("doc.pdf", "application/pdf", "%PDF-1.4 xxxxxxxxxxxx".getBytes())))
                .andExpect(status().isBadRequest());
        mvc.perform(upload(admin, file("empty.jpg", "image/jpeg", new byte[0]))).andExpect(status().isBadRequest());
    }

    @Test
    void upload_rejectsFilesOver5MB_andStoresNothingFromTheBatch() throws Exception {
        mvc.perform(upload(admin, file("ok.jpg", "image/jpeg", jpeg(1000)),
                        file("big.jpg", "image/jpeg", jpeg(5 * 1024 * 1024 + 1))))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/cars/" + carId)).andExpect(jsonPath("$.images", hasSize(0)));   // ทั้งชุดไม่ถูกเก็บ
        uploadOk(file("exact.jpg", "image/jpeg", jpeg(5 * 1024 * 1024)));   // 5MB พอดีผ่าน
    }

    @Test
    void upload_limitsTo10ImagesPerCar() throws Exception {
        MockMultipartFile[] ten = IntStream.range(0, 10).mapToObj(i -> file("i" + i + ".jpg", "image/jpeg", jpeg(50)))
                .toArray(MockMultipartFile[]::new);
        uploadOk(ten);
        mvc.perform(upload(admin, file("11.jpg", "image/jpeg", jpeg(50)))).andExpect(status().isBadRequest());
    }

    @Test
    void upload_requiresAdmin() throws Exception {
        mvc.perform(upload(user1, file("a.jpg", "image/jpeg", jpeg(50)))).andExpect(status().isForbidden());
        mvc.perform(multipart("/api/admin/cars/" + carId + "/images").file(file("a.jpg", "image/jpeg", jpeg(50))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void setPrimary_andDelete_promotesNextImage_andRemovesFile() throws Exception {
        JsonNode car = uploadOk(file("a.jpg", "image/jpeg", jpeg(60)), file("b.png", "image/png", png(60)));
        long first = car.get("images").get(0).get("id").asLong();
        long second = car.get("images").get(1).get("id").asLong();
        String firstUrl = car.get("images").get(0).get("imageUrl").asText();

        mvc.perform(put("/api/admin/cars/" + carId + "/images/" + second + "/primary").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.primaryImageUrl").value(car.get("images").get(1).get("imageUrl").asText()))
                .andExpect(jsonPath("$.images[?(@.primary==true)]", hasSize(1)));

        // ลบรูปที่ไม่ใช่หลัก
        Path file = UPLOAD_DIR.resolve(firstUrl.substring("/uploads/".length()));
        org.junit.jupiter.api.Assertions.assertTrue(Files.exists(file));
        mvc.perform(delete("/api/admin/cars/" + carId + "/images/" + first).header("Authorization", admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.images", hasSize(1)));
        org.junit.jupiter.api.Assertions.assertFalse(Files.exists(file));
        mvc.perform(get(firstUrl)).andExpect(status().isNotFound());

        // ลบรูปหลักตัวสุดท้าย → ไม่เหลือรูป
        mvc.perform(delete("/api/admin/cars/" + carId + "/images/" + second).header("Authorization", admin))
                .andExpect(jsonPath("$.images", hasSize(0))).andExpect(jsonPath("$.primaryImageUrl").doesNotExist());
        mvc.perform(delete("/api/admin/cars/" + carId + "/images/" + second).header("Authorization", admin))
                .andExpect(status().isNotFound());
    }

    @Test
    void deletingPrimary_promotesAnotherImage() throws Exception {
        JsonNode car = uploadOk(file("a.jpg", "image/jpeg", jpeg(60)), file("b.png", "image/png", png(60)));
        long primary = car.get("images").get(0).get("id").asLong();
        mvc.perform(delete("/api/admin/cars/" + carId + "/images/" + primary).header("Authorization", admin))
                .andExpect(jsonPath("$.images", hasSize(1)))
                .andExpect(jsonPath("$.images[0].primary").value(true));
    }

    @Test
    void deletingCar_removesItsImageFiles() throws Exception {
        JsonNode car = uploadOk(file("a.jpg", "image/jpeg", jpeg(60)));
        Path file = UPLOAD_DIR.resolve(car.get("images").get(0).get("imageUrl").asText().substring("/uploads/".length()));
        org.junit.jupiter.api.Assertions.assertTrue(Files.exists(file));
        mvc.perform(delete("/api/admin/cars/" + carId).header("Authorization", admin)).andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertFalse(Files.exists(file));
    }

    @Test
    void slipsFolderIsNotPubliclyServed() throws Exception {
        mvc.perform(get("/uploads/slips/anything.jpg")).andExpect(status().isUnauthorized());
        mvc.perform(get("/uploads/../application.yml")).andExpect(status().is4xxClientError());
    }
}
