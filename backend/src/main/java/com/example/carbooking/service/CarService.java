package com.example.carbooking.service;

import static com.example.carbooking.repository.CarSpecifications.*;

import com.example.carbooking.dto.*;
import com.example.carbooking.entity.*;
import com.example.carbooking.exception.*;
import com.example.carbooking.repository.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CarService {
    private final CarRepository carRepository;
    private final BookingRepository bookingRepository;
    private final ReviewRepository reviewRepository;
    private final FileStorageService storage;
    private final BookingPolicy policy;

    public CarService(CarRepository carRepository, BookingRepository bookingRepository,
                      ReviewRepository reviewRepository, FileStorageService storage, BookingPolicy policy) {
        this.carRepository = carRepository;
        this.bookingRepository = bookingRepository;
        this.reviewRepository = reviewRepository;
        this.storage = storage;
        this.policy = policy;
    }

    // ---------- ฝั่งลูกค้า ----------

    /** ค้นหารถ: แสดงเฉพาะรถ AVAILABLE; ถ้าส่งวันที่มา จะกรองเอาเฉพาะรถที่ว่างตลอดช่วงนั้น */
    @Transactional(readOnly = true)
    public PageResponse<CarResponse> search(CarType type, BigDecimal minPrice, BigDecimal maxPrice, Integer seats,
                                            LocalDate startDate, LocalDate endDate, boolean withPhoto, String sort,
                                            int page, int size) {
        Specification<Car> spec = hasStatus(CarStatus.AVAILABLE);
        if (type != null) spec = spec.and(hasType(type));
        if (minPrice != null) spec = spec.and(priceAtLeast(minPrice));
        if (maxPrice != null) spec = spec.and(priceAtMost(maxPrice));
        if (seats != null) spec = spec.and(seatsAtLeast(seats));   // ที่นั่ง >= ค่าที่ระบุ
        if (withPhoto) spec = spec.and(hasPhoto());

        if (startDate != null || endDate != null) {
            if (startDate == null || endDate == null) {
                throw new BadRequestException("ต้องระบุทั้งวันรับรถและวันคืนรถ");
            }
            policy.validateDates(startDate, endDate);   // กติกาเดียวกับตอนจองจริง
            spec = spec.and(availableBetween(startDate, endDate));
        }
        return toPage(carRepository.findAll(spec, pageable(page, size, sort)));
    }

    @Transactional(readOnly = true)
    public CarResponse getById(Long id) {
        return toResponse(findOrThrow(id));
    }

    /** ช่วงวันที่ถูกจองแล้ว (สำหรับปฏิทินหน้า Car Detail) */
    @Transactional(readOnly = true)
    public List<BookedRangeResponse> availability(Long id) {
        findOrThrow(id);
        return bookingRepository.findUpcomingByCar(id, BookingStatus.BLOCKING, policy.today()).stream()
                .map(b -> new BookedRangeResponse(b.getStartDate(), b.getEndDate())).toList();
    }

    // ---------- ฝั่ง admin ----------

    @Transactional(readOnly = true)
    public PageResponse<CarResponse> adminList(CarStatus status, String keyword, int page, int size) {
        Specification<Car> spec = Specification.where(null);
        if (status != null) spec = spec.and(hasStatus(status));
        if (keyword != null && !keyword.isBlank()) spec = spec.and(keyword(keyword.trim()));
        return toPage(carRepository.findAll(spec, pageable(page, size, "newest")));
    }

    @Transactional
    public CarResponse create(CarRequest req) {
        if (carRepository.existsByPlateNumber(req.plateNumber().trim())) {   // เช็กด้วยค่าเดียวกับที่จะบันทึก (trim แล้ว)
            throw new ConflictException("ทะเบียนรถนี้มีอยู่ในระบบแล้ว");
        }
        Car car = new Car();
        apply(car, req);
        return toResponse(carRepository.save(car));
    }

    @Transactional
    public CarResponse update(Long id, CarRequest req) {
        Car car = findOrThrow(id);
        if (carRepository.existsByPlateNumberAndIdNot(req.plateNumber().trim(), id)) {
            throw new ConflictException("ทะเบียนรถนี้มีอยู่ในระบบแล้ว");
        }
        apply(car, req);
        return toResponse(car);   // entity ที่โหลดมาใน transaction จะถูกบันทึกอัตโนมัติ (dirty checking)
    }

    @Transactional
    public void delete(Long id) {
        Car car = findOrThrow(id);
        if (bookingRepository.existsByCarId(id)) {
            throw new ConflictException("รถคันนี้มีประวัติการจอง ลบไม่ได้ — ให้เปลี่ยนสถานะเป็น MAINTENANCE แทน");
        }
        List<String> files = car.getImages().stream().map(i -> i.getImageUrl().replaceFirst("^/uploads/", "")).toList();
        carRepository.delete(car);
        carRepository.flush();
        files.forEach(storage::delete);   // ลบไฟล์รูปออกจากดิสก์ด้วย
    }

    // ---------- helper ----------

    /** แปลง Car → DTO พร้อมคะแนนรีวิว */
    public CarResponse toResponse(Car car) {
        return toResponses(List.of(car)).get(0);
    }

    private PageResponse<CarResponse> toPage(Page<Car> page) {
        List<CarResponse> content = toResponses(page.getContent());
        return new PageResponse<>(content, page.getNumber(), page.getSize(), page.getTotalElements(), page.getTotalPages());
    }

    private List<CarResponse> toResponses(List<Car> cars) {
        if (cars.isEmpty()) return List.of();
        Map<Long, ReviewRepository.RatingSummary> ratings = reviewRepository
                .summarize(cars.stream().map(Car::getId).toList()).stream()
                .collect(Collectors.toMap(ReviewRepository.RatingSummary::getCarId, Function.identity()));
        return cars.stream().map(c -> {
            var s = ratings.get(c.getId());
            Double avg = s == null ? null : BigDecimal.valueOf(s.getAvg()).setScale(1, RoundingMode.HALF_UP).doubleValue();
            return CarResponse.from(c, avg, s == null ? 0 : s.getCnt());
        }).toList();
    }

    private Car findOrThrow(Long id) {
        return carRepository.findById(id).orElseThrow(() -> new NotFoundException("ไม่พบรถที่ระบุ"));
    }

    private void apply(Car car, CarRequest r) {
        car.setBrand(r.brand().trim());
        car.setModel(r.model().trim());
        car.setYear(r.year());
        car.setPlateNumber(r.plateNumber().trim());
        car.setType(r.type());
        car.setSeats(r.seats());
        car.setTransmission(r.transmission());
        car.setFuelType(r.fuelType());
        car.setPricePerDay(r.pricePerDay());
        car.setDescription(r.description());
        car.setStatus(r.status() != null ? r.status() : CarStatus.AVAILABLE);
    }

    private Pageable pageable(int page, int size, String sort) {
        Sort s = switch (sort == null ? "" : sort) {
            case "priceAsc" -> Sort.by("pricePerDay").ascending();
            case "priceDesc" -> Sort.by("pricePerDay").descending();
            default -> Sort.by("id").descending();
        };
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50), s);
    }
}
