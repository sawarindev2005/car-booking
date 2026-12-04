package com.example.carbooking.exception;

import org.springframework.http.HttpStatus;

// exception พื้นฐานที่มี HTTP status ติดไปด้วย
public class ApiException extends RuntimeException {
    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() { return status; }
}
