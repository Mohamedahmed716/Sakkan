package com.sakan.admin.dto;

import jakarta.validation.constraints.NotNull;

/** Admin toggle for enabling or disabling a user account (M1-P2-12). */
public record SetUserEnabledRequest(@NotNull Boolean enabled) {}
