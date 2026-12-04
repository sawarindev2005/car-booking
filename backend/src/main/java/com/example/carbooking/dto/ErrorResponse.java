package com.example.carbooking.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.LocalDateTime;
import java.util.Map;

// รูปแบบ error JSON เดียวกันทั้งระบบ
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorResponse(LocalDateTime timestamp, int status, String error, String message,
                            String path, Map<String, String> fieldErrors) {
}
