package com.sakan.report.dto;

import java.time.Instant;

import com.sakan.report.domain.ListingReport;
import com.sakan.report.domain.ListingReportStatus;

public record ListingReportResponse(
        Long id,
        Long propertyId,
        Long reporterId,
        String reason,
        ListingReportStatus status,
        Instant createdAt) {

    public static ListingReportResponse from(ListingReport report) {
        return new ListingReportResponse(report.getId(), report.getPropertyId(), report.getReporterId(),
                report.getReason(), report.getStatus(), report.getCreatedAt());
    }
}
