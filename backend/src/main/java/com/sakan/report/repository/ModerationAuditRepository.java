package com.sakan.report.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.sakan.report.domain.ModerationAudit;

public interface ModerationAuditRepository extends JpaRepository<ModerationAudit, Long> {
}
