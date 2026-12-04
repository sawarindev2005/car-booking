package com.example.carbooking.service;

import com.example.carbooking.dto.CarResponse;
import com.example.carbooking.entity.Car;
import com.example.carbooking.entity.CarImage;
import com.example.carbooking.exception.BadRequestException;
import com.example.carbooking.exception.NotFoundException;
import com.example.carbooking.repository.CarRepository;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class CarImageService {
    static final int MAX_IMAGES_PER_CAR = 10;
    private static final String URL_PREFIX = "/uploads/";

    private final CarRepository carRepository;
    private final FileStorageService storage;
    private final CarService carService;

    public CarImageService(CarRepository carRepository, FileStorageService storage, CarService carService) {
        this.carRepository = carRepository;
        this.storage = storage;
        this.carService = carService;
    }

    @Transactional
    public CarResponse addImages(Long carId, List<MultipartFile> files) {
        Car car = find(carId);
        if (files == null || files.isEmpty()) throw new BadRequestException("กรุณาเลือกไฟล์ภาพ");
        if (car.getImages().size() + files.size() > MAX_IMAGES_PER_CAR) {
            throw new BadRequestException("แต่ละคันมีรูปได้ไม่เกิน " + MAX_IMAGES_PER_CAR + " รูป");
        }
        List<String> stored = new ArrayList<>();
        try {
            for (MultipartFile f : files) {
                String rel = storage.store(f, "cars");
                stored.add(rel);
            }
        } catch (RuntimeException e) {
            stored.forEach(storage::delete);   // ถ้าไฟล์ใดไฟล์หนึ่งไม่ผ่าน ไม่เก็บทั้งชุด
            throw e;
        }
        boolean hasPrimary = car.getImages().stream().anyMatch(CarImage::isPrimary);
        for (String rel : stored) {
            CarImage img = new CarImage();
            img.setCar(car);
            img.setImageUrl(URL_PREFIX + rel);
            img.setPrimary(!hasPrimary);   // รูปแรกของรถเป็นรูปหลักอัตโนมัติ
            hasPrimary = true;
            car.getImages().add(img);
        }
        carRepository.saveAndFlush(car);
        return carService.toResponse(car);
    }

    @Transactional
    public CarResponse setPrimary(Long carId, Long imageId) {
        Car car = find(carId);
        CarImage target = car.getImages().stream().filter(i -> i.getId().equals(imageId)).findFirst()
                .orElseThrow(() -> new NotFoundException("ไม่พบรูปภาพ"));
        car.getImages().forEach(i -> i.setPrimary(i == target));
        return carService.toResponse(car);
    }

    @Transactional
    public CarResponse deleteImage(Long carId, Long imageId) {
        Car car = find(carId);
        CarImage target = car.getImages().stream().filter(i -> i.getId().equals(imageId)).findFirst()
                .orElseThrow(() -> new NotFoundException("ไม่พบรูปภาพ"));
        car.getImages().remove(target);   // orphanRemoval จะลบแถวใน DB
        if (target.isPrimary() && !car.getImages().isEmpty()) car.getImages().get(0).setPrimary(true);
        carRepository.saveAndFlush(car);
        storage.delete(target.getImageUrl().substring(URL_PREFIX.length()));
        return carService.toResponse(car);
    }

    private Car find(Long id) {
        return carRepository.findById(id).orElseThrow(() -> new NotFoundException("ไม่พบรถที่ระบุ"));
    }
}
