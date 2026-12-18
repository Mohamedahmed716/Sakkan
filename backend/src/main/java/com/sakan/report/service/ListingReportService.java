package com.sakan.report.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.BusinessConflictException;
import com.sakan.common.exception.InvalidStatusTransitionException;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.response.PageResponse;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.common.statemachine.StatusTransitionService;
import com.sakan.common.statemachine.StatusTransitions;
import com.sakan.property.domain.Property;
import com.sakan.property.domain.PropertyStatus;
import com.sakan.property.repository.PropertyRepository;
import com.sakan.report.domain.ListingReport;
import com.sakan.report.domain.ListingReportStatus;
import com.sakan.report.domain.ListingReportStatusTransitions;
import com.sakan.report.dto.CreateListingReportRequest;
import com.sakan.report.dto.ListingReportQueueItemResponse;
import com.sakan.report.dto.ListingReportResponse;
import com.sakan.report.repository.ListingReportRepository;

@Service
@Transactional
public class ListingReportService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final StatusTransitions<PropertyStatus> PROPERTY_TRANSITIONS =
            StatusTransitions.from(PropertyStatus.class, PropertyStatus::allowedTargets);

    private final ListingReportRepository reportRepository;
    private final PropertyRepository propertyRepository;
    private final StatusTransitionService statusTransitionService;

    public ListingReportService(ListingReportRepository reportRepository, PropertyRepository propertyRepository,
            StatusTransitionService statusTransitionService) {
        this.reportRepository = reportRepository;
        this.propertyRepository = propertyRepository;
        this.statusTransitionService = statusTransitionService;
    }

    public ListingReportResponse create(CreateListingReportRequest request, AuthenticatedUser actor) {
        Property property = propertyRepository.findByIdForUpdate(request.propertyId())
                .filter(candidate -> candidate.getStatus() == PropertyStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Published listing " + request.propertyId() + " not found"));

        boolean alreadyReported = reportRepository.existsByPropertyIdAndReporterIdAndStatus(
                property.getId(), actor.id(), ListingReportStatus.OPEN);
        if (alreadyReported) {
            throw new BusinessConflictException("Duplicate report", "duplicate-open-report",
                    "You already have an open report for this listing");
        }

        ListingReport report = reportRepository.save(
                ListingReport.open(property.getId(), actor.id(), request.reason()));
        statusTransitionService.publishInitialStatus(
                "ListingReport", report.getId(), ListingReportStatus.OPEN, actorName(actor));
        return ListingReportResponse.from(report);
    }

    @Transactional(readOnly = true)
    public PageResponse<ListingReportQueueItemResponse> listReports(ListingReportStatus status, int page, int size) {
        if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new IllegalArgumentException("Page must be non-negative and size must be between 1 and 100");
        }
        Page<ListingReportQueueItemResponse> results = reportRepository.findQueueItems(
                status,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
        return PageResponse.from(results);
    }

    public ListingReportResponse dismiss(Long reportId, AuthenticatedUser actor) {
        ListingReport report = findForUpdate(reportId);
        transitionReport(report, ListingReportStatus.DISMISSED, actor);
        return ListingReportResponse.from(reportRepository.save(report));
    }

    public ListingReportResponse removeListing(Long reportId, AuthenticatedUser actor) {
        ListingReport report = findForUpdate(reportId);
        ListingReportStatusTransitions.rules().assertAllowed(report.getStatus(), ListingReportStatus.REMOVED);

        Property property = propertyRepository.findByIdForUpdate(report.getPropertyId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Listing " + report.getPropertyId() + " not found"));
        if (property.getStatus() != PropertyStatus.ARCHIVED) {
            PropertyStatus previous = property.getStatus();
            statusTransitionService.transition("Property", property.getId(), previous, PropertyStatus.ARCHIVED,
                    actorName(actor), PROPERTY_TRANSITIONS, property::setStatus);
            propertyRepository.save(property);
        }

        transitionReport(report, ListingReportStatus.REMOVED, actor);
        return ListingReportResponse.from(reportRepository.save(report));
    }

    private ListingReport findForUpdate(Long reportId) {
        return reportRepository.findByIdForUpdate(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Listing report " + reportId + " not found"));
    }

    private void transitionReport(ListingReport report, ListingReportStatus target, AuthenticatedUser actor) {
        ListingReportStatusTransitions.rules().assertAllowed(report.getStatus(), target);
        statusTransitionService.transition("ListingReport", report.getId(), report.getStatus(), target,
                actorName(actor), ListingReportStatusTransitions.rules(), report::setStatus);
    }

    private String actorName(AuthenticatedUser actor) {
        if (actor == null || actor.id() == null) {
            throw new InvalidStatusTransitionException("An authenticated actor is required for moderation changes");
        }
        return "user:" + actor.id();
    }
}
