package com.sakan.auth.dto;

import com.sakan.user.domain.RoleName;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/** Profile completion payload for Google-registered accounts lacking a phone number (M1-P2-09). */
public record CompleteProfileRequest(
        @NotBlank(message = "Phone is required")
        @Pattern(regexp = "^\\+[1-9]\\d{1,14}$", message = "Phone must be in E.164 format (e.g. +201012345678)")
        String phone,
        RoleName role
) {}
