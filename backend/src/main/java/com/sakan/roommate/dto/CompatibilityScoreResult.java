package com.sakan.roommate.dto;

public record CompatibilityScoreResult(
        int totalScore,
        int cityScore,
        int budgetScore,
        int moveInScore,
        int lifestyleScore,
        int conflictPenalty,
        boolean differentCityCapApplied) {
}
