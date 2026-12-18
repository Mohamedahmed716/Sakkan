package com.sakan.review.dto;

import java.time.Instant;

public record ReviewResponse(
        Long id,
        Long reviewerId,
        Long agentId,
        Long viewingId,
        Long contractId,
        int rating,
        String comment,
        Instant createdAt) {
}
