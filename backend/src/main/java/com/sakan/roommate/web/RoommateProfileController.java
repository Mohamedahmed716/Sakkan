package com.sakan.roommate.web;

import java.net.URI;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sakan.common.security.CurrentUserProvider;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.UpsertRoommateProfileRequest;
import com.sakan.roommate.service.RoommateProfileService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@Tag(name = "Roommate Profiles", description = "Create, retrieve, and update tenant roommate profiles (FR-41)")
@RestController
@RequestMapping("/api/roommates/profile")
@PreAuthorize("hasRole('BUYER_TENANT')")
public class RoommateProfileController {

    private static final URI MY_PROFILE_URI = URI.create("/api/roommates/profile/me");

    private final RoommateProfileService profileService;
    private final CurrentUserProvider currentUserProvider;

    public RoommateProfileController(
            RoommateProfileService profileService,
            CurrentUserProvider currentUserProvider) {
        this.profileService = profileService;
        this.currentUserProvider = currentUserProvider;
    }

    @Operation(
            summary = "Create roommate profile",
            description = "Creates the authenticated tenant's single roommate profile.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Roommate profile created"),
            @ApiResponse(responseCode = "400", description = "Validation error, invalid city, past move-in date, or contradictory tags"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "403", description = "Caller is not a BUYER_TENANT"),
            @ApiResponse(responseCode = "409", description = "Tenant already has a roommate profile")
    })
    @PostMapping
    public ResponseEntity<RoommateProfileResponse> createProfile(
            @Valid @RequestBody UpsertRoommateProfileRequest request,
            @RequestHeader(value = HttpHeaders.ACCEPT_LANGUAGE, required = false) String acceptLanguage) {
        // Uses CurrentUserProvider because SecurityConfig binds Jwt/UserDetails rather than AuthenticatedUser.
        RoommateProfileResponse created = profileService.createProfile(
                request, currentUserProvider.require(), acceptLanguage);
        return ResponseEntity.created(MY_PROFILE_URI).body(created);
    }

    @Operation(
            summary = "Get my roommate profile",
            description = "Returns the authenticated tenant's roommate profile with localized city name.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Roommate profile returned"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "403", description = "Caller is not a BUYER_TENANT"),
            @ApiResponse(responseCode = "404", description = "Roommate profile not found")
    })
    @GetMapping("/me")
    public ResponseEntity<RoommateProfileResponse> getMyProfile(
            @RequestHeader(value = HttpHeaders.ACCEPT_LANGUAGE, required = false) String acceptLanguage) {
        return ResponseEntity.ok(profileService.getMyProfile(currentUserProvider.require(), acceptLanguage));
    }

    @Operation(
            summary = "Update my roommate profile",
            description = "Updates the authenticated tenant's roommate profile.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Roommate profile updated"),
            @ApiResponse(responseCode = "400", description = "Validation error, invalid city, past move-in date, or contradictory tags"),
            @ApiResponse(responseCode = "401", description = "Authentication required"),
            @ApiResponse(responseCode = "403", description = "Caller is not a BUYER_TENANT"),
            @ApiResponse(responseCode = "404", description = "Roommate profile not found")
    })
    @PutMapping("/me")
    public ResponseEntity<RoommateProfileResponse> updateMyProfile(
            @Valid @RequestBody UpsertRoommateProfileRequest request,
            @RequestHeader(value = HttpHeaders.ACCEPT_LANGUAGE, required = false) String acceptLanguage) {
        return ResponseEntity.ok(profileService.updateMyProfile(
                request, currentUserProvider.require(), acceptLanguage));
    }
}
