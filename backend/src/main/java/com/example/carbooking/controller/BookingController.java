package com.example.carbooking.controller;

import com.example.carbooking.dto.*;
import com.example.carbooking.security.AuthUser;
import com.example.carbooking.service.BookingService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {
    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingResponse create(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody BookingRequest req) {
        return bookingService.create(user.id(), req);
    }

    @GetMapping("/my")
    public List<BookingResponse> my(@AuthenticationPrincipal AuthUser user) {
        return bookingService.myBookings(user.id());
    }

    @PatchMapping("/{id}/cancel")
    public BookingResponse cancel(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        return bookingService.cancel(user.id(), id);
    }
}
