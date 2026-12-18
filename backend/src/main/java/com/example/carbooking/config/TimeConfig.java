package com.example.carbooking.config;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * นาฬิกากลางของระบบ: ทุกจุดที่ต้องรู้ว่า "วันนี้" คือวันไหนให้ถามจาก Clock นี้ แทน LocalDate.now()
 * - คอนเทนเนอร์มักตั้งเป็น UTC ช่วง 00:00-07:00 ของไทย LocalDate.now() จึงได้ "เมื่อวาน"
 * - test สลับเป็นนาฬิกาตายตัวได้ (เช่น ทดสอบช่วงหลังเที่ยงคืน)
 */
@Configuration
public class TimeConfig {

    @Bean
    Clock clock(@Value("${app.timezone}") String zone) {
        return Clock.system(ZoneId.of(zone));
    }
}
