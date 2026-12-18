package com.sakan.viewing.dto;

import com.sakan.viewing.domain.ViewingStatus;

public record ViewingReviewDetails(Long id, Long buyerId, Long propertyId, ViewingStatus status) {
}
