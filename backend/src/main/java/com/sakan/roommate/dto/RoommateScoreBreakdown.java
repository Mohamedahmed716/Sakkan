package com.sakan.roommate.dto;

import com.sakan.roommate.service.RoommateCompatibilityScorer;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Transparent compatibility score breakdown returned with each roommate suggestion (SCRUM-335).
 */
@Schema(description = "Compatibility score breakdown with per-dimension maxima and penalty details")
public record RoommateScoreBreakdown(
        @Schema(description = "Final clamped compatibility score (0-100)", example = "92")
        int totalScore,
        @Schema(description = "City match score", example = "35")
        int cityScore,
        @Schema(description = "Maximum possible city score", example = "35")
        int cityMax,
        @Schema(description = "Budget overlap/proximity score", example = "27")
        int budgetScore,
        @Schema(description = "Maximum possible budget score", example = "30")
        int budgetMax,
        @Schema(description = "Move-in date proximity score", example = "20")
        int moveInScore,
        @Schema(description = "Maximum possible move-in date score", example = "20")
        int moveInMax,
        @Schema(description = "Lifestyle tags similarity score (after mild conflicts)", example = "10")
        int lifestyleScore,
        @Schema(description = "Maximum possible lifestyle score", example = "15")
        int lifestyleMax,
        @Schema(description = "Total penalty deducted for severe lifestyle conflicts", example = "0")
        int conflictPenalty,
        @Schema(description = "True when candidates are in different cities and totalScore is scaled into [0, differentCityCap]", example = "false")
        boolean differentCityCapApplied,
        @Schema(description = "Maximum totalScore allowed when differentCityCapApplied is true", example = "30")
        int differentCityCap) {

    public static RoommateScoreBreakdown from(CompatibilityScoreResult result) {
        return new RoommateScoreBreakdown(
                result.totalScore(),
                result.cityScore(),
                RoommateCompatibilityScorer.CITY_MAX,
                result.budgetScore(),
                RoommateCompatibilityScorer.BUDGET_MAX,
                result.moveInScore(),
                RoommateCompatibilityScorer.MOVE_IN_MAX,
                result.lifestyleScore(),
                RoommateCompatibilityScorer.LIFESTYLE_MAX,
                result.conflictPenalty(),
                result.differentCityCapApplied(),
                RoommateCompatibilityScorer.DIFFERENT_CITY_CAP);
    }
}
