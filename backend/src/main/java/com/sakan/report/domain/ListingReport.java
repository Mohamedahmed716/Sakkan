package com.sakan.report.domain;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "listing_report")
public class ListingReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "property_id", nullable = false, updatable = false)
    private Long propertyId;

    @Column(name = "reporter_id", nullable = false, updatable = false)
    private Long reporterId;

    @Column(nullable = false, length = 2000, updatable = false)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private ListingReportStatus status = ListingReportStatus.OPEN;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ListingReport() {
    }

    public static ListingReport open(Long propertyId, Long reporterId, String reason) {
        ListingReport report = new ListingReport();
        report.propertyId = Objects.requireNonNull(propertyId, "propertyId must not be null");
        report.reporterId = Objects.requireNonNull(reporterId, "reporterId must not be null");
        report.reason = Objects.requireNonNull(reason, "reason must not be null").strip();
        report.status = ListingReportStatus.OPEN;
        return report;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getPropertyId() { return propertyId; }
    public Long getReporterId() { return reporterId; }
    public String getReason() { return reason; }
    public ListingReportStatus getStatus() { return status; }
    public void setStatus(ListingReportStatus status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
