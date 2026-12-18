package com.sakan.roommate.web;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sakan.common.response.PageResponse;
import com.sakan.common.security.CurrentUserProvider;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.RoommateSuggestionResponse;
import com.sakan.roommate.dto.UpdateRoommateActiveRequest;
import com.sakan.roommate.service.RoommateSuggestionService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

/**
 * REST endpoints for ranked roommate suggestions and profile discoverability toggling (FR-43).
 */
@Tag(name = "Roommate Suggestions", description = "Ranked roommate suggestions and discoverability toggle (FR-43)")
@RestController
@RequestMapping("/api/roommates")
@PreAuthorize("hasRole('BUYER_TENANT')")
public class RoommateSuggestionController {

    private final RoommateSuggestionService suggestionService;
    private final CurrentUserProvider currentUserProvider;

    public RoommateSuggestionController(
            RoommateSuggestionService suggestionService,
            CurrentUserProvider currentUserProvider) {
        this.suggestionService = suggestionService;
        this.currentUserProvider = currentUserProvider;
    }

    @Operation(
            summary = "Get ranked roommate suggestions",
            description = "Returns paginated, privacy-safe roommate suggestions ranked deterministically by "
                    + "totalScore DESC, cityScore DESC, updatedAt DESC, profileId ASC within a bounded pool "
                    + "of up to 500 active, enabled candidates. A paused caller (active=false) may still view "
                    + "suggestions read-only while remaining hidden from others. When differentCityCapApplied "
                    + "is true, totalScore is scaled proportionally into [0, differentCityCap] (30).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Paginated ranked roommate suggestions returned"),
            @ApiResponse(responseCode = "400", description = "Invalid page, size (>50 or <1), minScore (outside 0..100), or scope"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "403", description = "Caller is not a BUYER_TENANT"),
            @ApiResponse(responseCode = "404", description = "Caller does not have a roommate profile yet")
    })
    @GetMapping("/suggestions")
    public ResponseEntity<PageResponse<RoommateSuggestionResponse>> getSuggestions(
            @Parameter(description = "Zero-based page index (default 0)")
            @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Page size (default 20, max 50)")
            @RequestParam(defaultValue = "20") int size,
            @Parameter(description = "Search scope: 'city' (default when omitted) or 'all'")
            @RequestParam(required = false) String scope,
            @Parameter(description = "Minimum total compatibility score filter (0..100, default 0)")
            @RequestParam(defaultValue = "0") int minScore,
            @RequestHeader(value = HttpHeaders.ACCEPT_LANGUAGE, required = false) String acceptLanguage) {
        return ResponseEntity.ok(suggestionService.getSuggestions(
                currentUserProvider.require(),
                page,
                size,
                scope,
                minScore,
                acceptLanguage));
    }

    @Operation(
            summary = "Pause or resume my roommate profile discoverability",
            description = "Idempotently sets whether the authenticated tenant's roommate profile appears in "
                    + "other users' suggestions. No-op calls do not bump updatedAt.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Updated roommate profile returned"),
            @ApiResponse(responseCode = "400", description = "Missing or null active field"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "403", description = "Caller is not a BUYER_TENANT"),
            @ApiResponse(responseCode = "404", description = "Caller does not have a roommate profile yet")
    })
    @PatchMapping("/profile/me/active")
    public ResponseEntity<RoommateProfileResponse> setMyProfileActive(
            @Valid @RequestBody UpdateRoommateActiveRequest request,
            @RequestHeader(value = HttpHeaders.ACCEPT_LANGUAGE, required = false) String acceptLanguage) {
        return ResponseEntity.ok(suggestionService.setMyProfileActive(
                request,
                currentUserProvider.require(),
                acceptLanguage));
    }
}
