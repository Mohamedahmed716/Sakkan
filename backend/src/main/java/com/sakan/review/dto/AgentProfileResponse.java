package com.sakan.review.dto;

import java.math.BigDecimal;

import com.sakan.common.response.PageResponse;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Public agent profile with aggregate rating and paginated review history")
public record AgentProfileResponse(
        @Schema(description = "Agent user ID", example = "42")
        Long id,
        @Schema(description = "Agent public username", example = "agent_karim")
        String username,
        @Schema(description = "Agent contact phone number", example = "+201012345678")
        String phone,
        @Schema(description = "Average rating from 0.00 to 5.00; 0.00 when unrated", example = "4.75")
        BigDecimal averageRating,
        @Schema(description = "Total number of submitted reviews", example = "12")
        long reviewCount,
        @Schema(description = "Paginated review history ordered newest first")
        PageResponse<AgentReviewItemResponse> reviews) {
}
