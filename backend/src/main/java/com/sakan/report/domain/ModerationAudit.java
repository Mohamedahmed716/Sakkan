package com.sakan.report.domain;

import java.time.Instant;
import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "moderation_audit")
public class ModerationAudit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "entity_type", nullable = false, length = 32, updatable = false)
    private String entityType;

    @Column(name = "entity_id", nullable = false, length = 64, updatable = false)
    private String entityId;

    @Column(name = "previous_status", length = 16, updatable = false)
    private String previousStatus;

    @Column(name = "new_status", nullable = false, length = 16, updatable = false)
    private String newStatus;

    @Column(name = "changed_by", nullable = false, length = 100, updatable = false)
    private String changedBy;

    @Column(name = "occurred_at", nullable = false, updatable = false)
    private Instant occurredAt;

    protected ModerationAudit() {
    }

    public static ModerationAudit from(String entityType, String entityId, String previousStatus,
            String newStatus, String changedBy, Instant occurredAt) {
        ModerationAudit audit = new ModerationAudit();
        audit.entityType = Objects.requireNonNull(entityType, "entityType must not be null");
        audit.entityId = Objects.requireNonNull(entityId, "entityId must not be null");
        audit.previousStatus = previousStatus;
        audit.newStatus = Objects.requireNonNull(newStatus, "newStatus must not be null");
        audit.changedBy = Objects.requireNonNull(changedBy, "changedBy must not be null");
        audit.occurredAt = Objects.requireNonNull(occurredAt, "occurredAt must not be null");
        return audit;
    }

    @PrePersist
    void onCreate() {
        if (occurredAt == null) {
            occurredAt = Instant.now();
        }
    }

    public Long getId() { return id; }
    public String getEntityType() { return entityType; }
    public String getEntityId() { return entityId; }
    public String getPreviousStatus() { return previousStatus; }
    public String getNewStatus() { return newStatus; }
    public String getChangedBy() { return changedBy; }
    public Instant getOccurredAt() { return occurredAt; }
}
