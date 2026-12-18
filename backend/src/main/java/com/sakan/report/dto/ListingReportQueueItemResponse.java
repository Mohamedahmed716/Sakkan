package com.sakan.report.dto;

import java.time.Instant;

import com.sakan.report.domain.ListingReportStatus;

public record ListingReportQueueItemResponse(
        Long id,
        Long propertyId,
        String propertyTitle,
        Long reporterId,
        String reason,
        ListingReportStatus status,
        Instant createdAt) {
}
