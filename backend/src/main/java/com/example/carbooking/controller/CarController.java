package com.example.carbooking.controller;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.CarType;
import com.example.carbooking.service.CarService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

// API สาธารณะ (ไม่ต้อง login)
@RestController
@RequestMapping("/api/cars")
public class CarController {
    private final CarService carService;

    public CarController(CarService carService) {
        this.carService = carService;
    }

    @GetMapping
    public PageResponse<CarResponse> list(
            @RequestParam(required = false) CarType type,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Integer seats,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(defaultValue = "false") boolean withPhoto,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size) {
        return carService.search(type, minPrice, maxPrice, seats, startDate, endDate, withPhoto, sort, page, size);
    }

    @GetMapping("/{id}")
    public CarResponse get(@PathVariable Long id) {
        return carService.getById(id);
    }

    @GetMapping("/{id}/availability")
    public List<BookedRangeResponse> availability(@PathVariable Long id) {
        return carService.availability(id);
    }
}
