package com.sakan.review.dto;

import java.math.BigDecimal;

import com.sakan.common.response.PageResponse;

public record AgentProfileResponse(
        Long id,
        String username,
        String phone,
        BigDecimal averageRating,
        long reviewCount,
        PageResponse<AgentReviewItemResponse> reviews) {
}
