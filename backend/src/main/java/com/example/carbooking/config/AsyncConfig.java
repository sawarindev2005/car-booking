package com.example.carbooking.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;

// เปิดใช้ @Async (ส่งอีเมลเบื้องหลัง ไม่ให้ผู้ใช้ต้องรอ)
@Configuration
@EnableAsync
public class AsyncConfig {
}
