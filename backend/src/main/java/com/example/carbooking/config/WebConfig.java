package com.example.carbooking.config;

import com.example.carbooking.service.FileStorageService;
import java.util.concurrent.TimeUnit;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final FileStorageService storage;

    public WebConfig(FileStorageService storage) {
        this.storage = storage;
    }

    // เสิร์ฟเฉพาะรูปรถเป็นสาธารณะที่ /uploads/cars/** — สลิปโอนเงินอยู่โฟลเดอร์ slips ไม่เปิดตรง ๆ (ต้องผ่าน API ที่ตรวจสิทธิ์)
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/cars/**")
                .addResourceLocations(storage.getRoot().resolve("cars").toUri().toString())
                .setCacheControl(CacheControl.maxAge(7, TimeUnit.DAYS).cachePublic());   // ชื่อไฟล์เป็น UUID แก้ไม่ได้ cache ได้นาน
    }
}
