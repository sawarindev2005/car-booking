package com.example.carbooking.controller;

import com.example.carbooking.dto.PaymentResponse;
import com.example.carbooking.security.AuthUser;
import com.example.carbooking.service.PaymentService;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
public class PaymentController {
    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    /** อัปโหลดสลิปโอนเงินของการจองตัวเอง (multipart field ชื่อ "slip") */
    @PostMapping(value = "/bookings/{id}/payment", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentResponse upload(@AuthenticationPrincipal AuthUser user, @PathVariable Long id,
                                  @RequestParam("slip") MultipartFile slip) {
        return paymentService.uploadSlip(user.id(), id, slip);
    }

    /** ดูรูปสลิป — เจ้าของหรือ admin เท่านั้น (ไม่ cache ในเบราว์เซอร์ร่วม) */
    @GetMapping("/payments/{id}/slip")
    public ResponseEntity<Resource> slip(@AuthenticationPrincipal AuthUser user, @PathVariable Long id) {
        var f = paymentService.getSlip(id, user);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(f.contentType()))
                .cacheControl(CacheControl.noStore())
                .body(f.resource());
    }
}
