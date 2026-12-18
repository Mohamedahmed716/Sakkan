package com.sakan.report.web;

import java.net.URI;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sakan.common.security.CurrentUserProvider;
import com.sakan.report.dto.CreateListingReportRequest;
import com.sakan.report.dto.ListingReportResponse;
import com.sakan.report.service.ListingReportService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/reports")
@Tag(name = "Listing Reports", description = "Report a listing and moderate submitted reports (FR-49, FR-50)")
public class ListingReportController {

    private final ListingReportService service;
    private final CurrentUserProvider currentUser;

    public ListingReportController(ListingReportService service, CurrentUserProvider currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Report a published listing",
            description = "Creates an open report for the published listing. Each authenticated user may have one open report per listing.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Listing report created"),
            @ApiResponse(responseCode = "400", description = "A reason is required and may not exceed 2000 characters"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "404", description = "Published listing not found"),
            @ApiResponse(responseCode = "409", description = "The caller already has an open report for this listing")
    })
    public ResponseEntity<ListingReportResponse> create(@Valid @RequestBody CreateListingReportRequest request) {
        ListingReportResponse created = service.create(request, currentUser.require());
        return ResponseEntity.created(URI.create("/api/reports/" + created.id())).body(created);
    }
}
