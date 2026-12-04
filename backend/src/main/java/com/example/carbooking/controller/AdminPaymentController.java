package com.example.carbooking.controller;

import com.example.carbooking.dto.PageResponse;
import com.example.carbooking.dto.PaymentResponse;
import com.example.carbooking.entity.PaymentStatus;
import com.example.carbooking.service.PaymentService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/payments")
public class AdminPaymentController {
    private final PaymentService paymentService;

    public AdminPaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @GetMapping
    public PageResponse<PaymentResponse> list(@RequestParam(required = false) PaymentStatus status,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        return paymentService.adminList(status, page, size);
    }

    @PatchMapping("/{id}/approve")
    public PaymentResponse approve(@PathVariable Long id) {
        return paymentService.approve(id);
    }

    @PatchMapping("/{id}/reject")
    public PaymentResponse reject(@PathVariable Long id) {
        return paymentService.reject(id);
    }
}
