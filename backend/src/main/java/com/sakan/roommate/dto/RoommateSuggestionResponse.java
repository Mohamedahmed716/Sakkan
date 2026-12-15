package com.sakan.roommate.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

import com.sakan.common.domain.Currency;
import com.sakan.roommate.domain.LifestyleTag;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Privacy-safe roommate suggestion item returned by {@code GET /api/roommates/suggestions} (FR-43).
 * Never exposes email, phone, or private account fields.
 */
@Schema(description = "Ranked roommate suggestion with privacy-safe profile details and score breakdown")
public record RoommateSuggestionResponse(
        @Schema(description = "Roommate profile ID", example = "42")
        Long profileId,
        @Schema(description = "Candidate tenant user ID", example = "17")
        Long tenantId,
        @Schema(description = "Safe display name (username, never email or phone)", example = "sara_m")
        String displayName,
        @Schema(description = "Preferred city location ID", example = "5")
        Long cityId,
        @Schema(description = "Localized city name according to Accept-Language", example = "Maadi", nullable = true)
        String cityName,
        @Schema(description = "Minimum monthly budget", example = "6000.00")
        BigDecimal budgetMin,
        @Schema(description = "Maximum monthly budget", example = "9000.00")
        BigDecimal budgetMax,
        @Schema(description = "Budget currency code", example = "EGP")
        Currency budgetCurrency,
        @Schema(description = "Target move-in date", example = "2027-02-01")
        LocalDate moveInDate,
        @Schema(description = "Selected lifestyle tags")
        Set<LifestyleTag> lifestyleTags,
        @Schema(description = "Optional roommate bio (max 500 chars)", example = "Quiet software engineer.", nullable = true)
        String bio,
        @Schema(description = "Profile last updated timestamp (UTC)")
        Instant updatedAt,
        @Schema(description = "Detailed compatibility score breakdown")
        RoommateScoreBreakdown score) {

    public RoommateSuggestionResponse {
        lifestyleTags = lifestyleTags == null
                ? Set.of()
                : Collections.unmodifiableSet(new LinkedHashSet<>(lifestyleTags));
    }
}
