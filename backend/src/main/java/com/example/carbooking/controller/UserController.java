package com.example.carbooking.controller;

import com.example.carbooking.dto.*;
import com.example.carbooking.security.AuthUser;
import com.example.carbooking.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {
    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal AuthUser user) {
        return userService.getMe(user.id());
    }

    @PutMapping("/me")
    public UserResponse update(@AuthenticationPrincipal AuthUser user, @Valid @RequestBody UpdateProfileRequest req) {
        return userService.updateMe(user.id(), req);
    }
}
