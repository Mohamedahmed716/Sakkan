package com.sakan.report.repository;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sakan.report.domain.ListingReport;
import com.sakan.report.domain.ListingReportStatus;
import com.sakan.report.dto.ListingReportQueueItemResponse;

import jakarta.persistence.LockModeType;

public interface ListingReportRepository extends JpaRepository<ListingReport, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ListingReport r where r.id = :id")
    Optional<ListingReport> findByIdForUpdate(@Param("id") Long id);

    boolean existsByPropertyIdAndReporterIdAndStatus(
            Long propertyId, Long reporterId, ListingReportStatus status);

    @Query("""
            select new com.sakan.report.dto.ListingReportQueueItemResponse(
                    r.id, r.propertyId, p.title, r.reporterId, r.reason, r.status, r.createdAt)
            from ListingReport r join com.sakan.property.domain.Property p on p.id = r.propertyId
            where r.status = :status
            """)
    Page<ListingReportQueueItemResponse> findQueueItems(
            @Param("status") ListingReportStatus status, Pageable pageable);
}
