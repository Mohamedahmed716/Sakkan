package com.sakan.roommate.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;

/**
 * Request body for {@code PATCH /api/roommates/profile/me/active} (SCRUM-336).
 */
@Schema(description = "Toggle whether the caller's roommate profile is active (discoverable) or paused")
public record UpdateRoommateActiveRequest(
        @Schema(description = "true to appear in roommate suggestions, false to pause discoverability", example = "false")
        @NotNull(message = "active is required")
        Boolean active) {
}
