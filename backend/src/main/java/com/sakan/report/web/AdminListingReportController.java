package com.sakan.report.web;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sakan.common.exception.ForbiddenOperationException;
import com.sakan.common.response.PageResponse;
import com.sakan.common.security.ActiveUserAuthoritiesResolver;
import com.sakan.common.security.CurrentUserProvider;
import com.sakan.report.domain.ListingReportStatus;
import com.sakan.report.dto.ListingReportQueueItemResponse;
import com.sakan.report.dto.ListingReportResponse;
import com.sakan.report.service.ListingReportService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/admin/reports")
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Listing Reports", description = "Review, dismiss, or remove listings reported by users")
public class AdminListingReportController {

    private final ListingReportService service;
    private final CurrentUserProvider currentUser;
    private final ActiveUserAuthoritiesResolver activeUserResolver;

    public AdminListingReportController(ListingReportService service,
                                        CurrentUserProvider currentUser,
                                        ActiveUserAuthoritiesResolver activeUserResolver) {
        this.service = service;
        this.currentUser = currentUser;
        this.activeUserResolver = activeUserResolver;
    }

    private void assertLiveAdmin(long actorId) {
        activeUserResolver.resolve(actorId).ifPresent(res -> {
            if (!res.enabled() || !res.roleNames().contains("ADMIN")) {
                throw new ForbiddenOperationException("Administrator access required");
            }
        });
    }

    @GetMapping
    @Operation(summary = "List listing reports",
            description = "Returns a paginated moderation queue filtered by report status (OPEN by default).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Filtered reports returned"),
            @ApiResponse(responseCode = "400", description = "Invalid page or size"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "403", description = "Administrator access required")
    })
    public ResponseEntity<PageResponse<ListingReportQueueItemResponse>> listReports(
            @RequestParam(defaultValue = "OPEN") ListingReportStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        assertLiveAdmin(currentUser.require().id());
        return ResponseEntity.ok(service.listReports(status, page, size));
    }

    @PatchMapping("/{id}/dismiss")
    @Operation(summary = "Dismiss an open listing report",
            description = "Closes an open report without changing the listing status.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Report dismissed"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "403", description = "Administrator access required"),
            @ApiResponse(responseCode = "404", description = "Report not found"),
            @ApiResponse(responseCode = "409", description = "Report is no longer open")
    })
    public ResponseEntity<ListingReportResponse> dismiss(@PathVariable Long id) {
        var actor = currentUser.require();
        assertLiveAdmin(actor.id());
        return ResponseEntity.ok(service.dismiss(id, actor));
    }

    @PatchMapping("/{id}/remove")
    @Operation(summary = "Remove a reported listing",
            description = "Archives the listing instead of deleting it and closes the open report as REMOVED.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Listing archived and report closed"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "403", description = "Administrator access required"),
            @ApiResponse(responseCode = "404", description = "Report or listing not found"),
            @ApiResponse(responseCode = "409", description = "Report is no longer open or listing cannot be archived")
    })
    public ResponseEntity<ListingReportResponse> removeListing(@PathVariable Long id) {
        var actor = currentUser.require();
        assertLiveAdmin(actor.id());
        return ResponseEntity.ok(service.removeListing(id, actor));
    }
}
