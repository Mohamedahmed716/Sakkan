package com.sakan.review.dto;

import java.math.BigDecimal;

public record AgentDirectoryItemResponse(
        Long id,
        String username,
        String phone,
        BigDecimal averageRating,
        long reviewCount) {
}
