package com.example.carbooking.controller;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.CarStatus;
import com.example.carbooking.service.CarImageService;
import com.example.carbooking.service.CarService;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.web.multipart.MultipartFile;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// จัดการรถ (เฉพาะ ADMIN — จะผูก security ในขั้นที่ 3)
@RestController
@RequestMapping("/api/admin/cars")
public class AdminCarController {
    private final CarService carService;
    private final CarImageService imageService;

    public AdminCarController(CarService carService, CarImageService imageService) {
        this.carService = carService;
        this.imageService = imageService;
    }

    @GetMapping
    public PageResponse<CarResponse> list(@RequestParam(required = false) CarStatus status,
                                          @RequestParam(required = false) String keyword,
                                          @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "20") int size) {
        return carService.adminList(status, keyword, page, size);
    }

    @GetMapping("/{id}")
    public CarResponse get(@PathVariable Long id) {
        return carService.getById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CarResponse create(@Valid @RequestBody CarRequest req) {
        return carService.create(req);
    }

    @PutMapping("/{id}")
    public CarResponse update(@PathVariable Long id, @Valid @RequestBody CarRequest req) {
        return carService.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        carService.delete(id);
    }

    // ---------- รูปภาพรถ (อัปโหลดได้หลายรูปในครั้งเดียว: multipart field "files") ----------

    @PostMapping(value = "/{id}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public CarResponse addImages(@PathVariable Long id, @RequestParam("files") List<MultipartFile> files) {
        return imageService.addImages(id, files);
    }

    @PutMapping("/{id}/images/{imageId}/primary")
    public CarResponse setPrimary(@PathVariable Long id, @PathVariable Long imageId) {
        return imageService.setPrimary(id, imageId);
    }

    @DeleteMapping("/{id}/images/{imageId}")
    public CarResponse deleteImage(@PathVariable Long id, @PathVariable Long imageId) {
        return imageService.deleteImage(id, imageId);
    }
}
