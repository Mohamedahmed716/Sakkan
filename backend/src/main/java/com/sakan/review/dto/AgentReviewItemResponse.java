package com.sakan.review.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Public review item displayed on an agent profile")
public record AgentReviewItemResponse(
        @Schema(description = "Review identifier", example = "105")
        Long id,
        @Schema(description = "Reviewer user identifier", example = "18")
        Long reviewerId,
        @Schema(description = "Sanitized public reviewer display name", example = "nadia")
        String reviewerName,
        @Schema(description = "Star rating between 1 and 5", example = "5")
        int rating,
        @Schema(description = "Optional review comment", example = "Very responsive and helpful during viewing.")
        String comment,
        @Schema(description = "UTC timestamp when the review was created")
        Instant createdAt) {
}
