package com.sakan.review.dto;

import java.time.Instant;

public record AgentReviewItemResponse(
        Long id,
        Long reviewerId,
        String reviewerName,
        int rating,
        String comment,
        Instant createdAt) {
}
