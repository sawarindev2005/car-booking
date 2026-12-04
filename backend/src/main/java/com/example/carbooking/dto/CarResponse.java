package com.example.carbooking.dto;

import com.example.carbooking.entity.*;
import java.math.BigDecimal;
import java.util.List;

public record CarResponse(
        Long id, String brand, String model, Integer year, String plateNumber,
        CarType type, Integer seats, Transmission transmission, FuelType fuelType,
        BigDecimal pricePerDay, String description, CarStatus status,
        String primaryImageUrl, List<CarImageResponse> images,
        Double averageRating, long reviewCount) {

    public static CarResponse from(Car c, Double averageRating, long reviewCount) {
        List<CarImageResponse> imgs = c.getImages().stream()
                .map(i -> new CarImageResponse(i.getId(), i.getImageUrl(), i.isPrimary())).toList();
        // รูปหลัก = รูปที่ตั้ง primary ไว้ ถ้าไม่มีใช้รูปแรก
        String primary = imgs.stream().filter(CarImageResponse::primary).findFirst()
                .or(() -> imgs.stream().findFirst())
                .map(CarImageResponse::imageUrl).orElse(null);
        return new CarResponse(c.getId(), c.getBrand(), c.getModel(), c.getYear(), c.getPlateNumber(),
                c.getType(), c.getSeats(), c.getTransmission(), c.getFuelType(),
                c.getPricePerDay(), c.getDescription(), c.getStatus(),
                primary, imgs, averageRating, reviewCount);
    }
}
