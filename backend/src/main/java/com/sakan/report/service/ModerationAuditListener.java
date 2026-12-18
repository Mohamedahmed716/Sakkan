package com.sakan.report.service;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.sakan.common.event.StatusChangedEvent;
import com.sakan.report.domain.ModerationAudit;
import com.sakan.report.repository.ModerationAuditRepository;

@Component
public class ModerationAuditListener {

    private final ModerationAuditRepository auditRepository;

    public ModerationAuditListener(ModerationAuditRepository auditRepository) {
        this.auditRepository = auditRepository;
    }

    @EventListener
    public void onStatusChanged(StatusChangedEvent event) {
        if (event == null || !("Property".equals(event.entityType()) || "ListingReport".equals(event.entityType()))) {
            return;
        }
        auditRepository.save(ModerationAudit.from(event.entityType(), event.entityId(), event.previousStatus(),
                event.newStatus(), event.actor(), event.occurredAt()));
    }
}
