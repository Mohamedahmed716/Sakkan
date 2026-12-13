package com.sakan.roommate.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.EnumSet;
import java.util.Objects;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.sakan.common.domain.Currency;
import com.sakan.roommate.domain.LifestyleTag;
import com.sakan.roommate.domain.RoommateProfile;
import com.sakan.roommate.dto.CompatibilityScoreResult;

@Component
public class RoommateCompatibilityScorer {

    private static final int CITY_MAX = 35;
    private static final int BUDGET_MAX = 30;
    private static final int MOVE_IN_MAX = 20;
    private static final int LIFESTYLE_MAX = 15;
    private static final int DIFFERENT_CITY_CAP = 30;
    private static final double NON_CITY_MAX = BUDGET_MAX + MOVE_IN_MAX + LIFESTYLE_MAX;

    private static final int MILD_CONFLICT_PENALTY = 3;
    private static final int SEVERE_CONFLICT_PENALTY = 20;

    private static final BigDecimal USD_TO_EGP = BigDecimal.valueOf(50);
    private static final BigDecimal FOUR = BigDecimal.valueOf(4);
    private static final BigDecimal REL_GAP_10_PCT = new BigDecimal("0.10");
    private static final BigDecimal REL_GAP_25_PCT = new BigDecimal("0.25");
    private static final BigDecimal REL_GAP_50_PCT = new BigDecimal("0.50");

    public CompatibilityScoreResult score(RoommateProfile first, RoommateProfile second) {
        if (first == null || second == null) {
            throw new IllegalArgumentException("Both roommate profiles must be non-null");
        }

        boolean sameCity = Objects.equals(first.getCityId(), second.getCityId());
        int cityScore = sameCity ? CITY_MAX : 0;
        int budgetScore = scoreBudget(first, second);
        int moveInScore = scoreMoveInDate(first.getMoveInDate(), second.getMoveInDate());

        Set<LifestyleTag> firstTags = first.getLifestyleTags();
        Set<LifestyleTag> secondTags = second.getLifestyleTags();
        int baseLifestyle = scoreBaseLifestyle(firstTags, secondTags);

        // Mild conflicts reduce only the lifestyle bucket; severe conflicts impose a -20 total penalty each.
        int mildConflicts = countMildConflicts(firstTags, secondTags);
        int lifestyleScore = Math.max(0, baseLifestyle - mildConflicts * MILD_CONFLICT_PENALTY);

        int severeConflicts = countSevereConflicts(firstTags, secondTags);
        int conflictPenalty = severeConflicts * SEVERE_CONFLICT_PENALTY;

        int totalScore;
        boolean differentCityCapApplied;
        if (sameCity) {
            totalScore = clamp(cityScore + budgetScore + moveInScore + lifestyleScore - conflictPenalty);
            differentCityCapApplied = false;
        } else {
            // Scale non-city points proportionally into [0, 30] so different-city matches stay in the lowest tier.
            int rawOther = Math.max(0, budgetScore + moveInScore + lifestyleScore - conflictPenalty);
            totalScore = clamp((int) Math.round(rawOther * (double) DIFFERENT_CITY_CAP / NON_CITY_MAX));
            differentCityCapApplied = true;
        }

        return new CompatibilityScoreResult(
                totalScore,
                cityScore,
                budgetScore,
                moveInScore,
                lifestyleScore,
                conflictPenalty,
                differentCityCapApplied);
    }

    private int scoreBudget(RoommateProfile first, RoommateProfile second) {
        BigDecimal aMin = toEgp(first.getBudgetMin(), first.getBudgetCurrency());
        BigDecimal aMax = toEgp(first.getBudgetMax(), first.getBudgetCurrency());
        BigDecimal bMin = toEgp(second.getBudgetMin(), second.getBudgetCurrency());
        BigDecimal bMax = toEgp(second.getBudgetMax(), second.getBudgetCurrency());

        BigDecimal overlapStart = aMin.max(bMin);
        BigDecimal overlapEnd = aMax.min(bMax);

        if (overlapStart.compareTo(overlapEnd) <= 0) {
            // Exact match (including identical single-point budgets) awards full 30 before IoU scaling.
            if (aMin.compareTo(bMin) == 0 && aMax.compareTo(bMax) == 0) {
                return BUDGET_MAX;
            }
            BigDecimal overlapLen = overlapEnd.subtract(overlapStart);
            BigDecimal unionLen = aMax.max(bMax).subtract(aMin.min(bMin));
            double iou = unionLen.compareTo(BigDecimal.ZERO) == 0
                    ? 1.0
                    : overlapLen.doubleValue() / unionLen.doubleValue();
            return (int) Math.round(20.0 + 10.0 * iou);
        }

        BigDecimal gap = overlapStart.subtract(overlapEnd);
        BigDecimal scaledGap = gap.multiply(FOUR);
        BigDecimal midSum = aMin.add(aMax).add(bMin).add(bMax);
        if (scaledGap.compareTo(midSum.multiply(REL_GAP_10_PCT)) <= 0) {
            return 14;
        }
        if (scaledGap.compareTo(midSum.multiply(REL_GAP_25_PCT)) <= 0) {
            return 9;
        }
        if (scaledGap.compareTo(midSum.multiply(REL_GAP_50_PCT)) <= 0) {
            return 4;
        }
        return 0;
    }

    private BigDecimal toEgp(BigDecimal amount, Currency currency) {
        return currency == Currency.USD ? amount.multiply(USD_TO_EGP) : amount;
    }

    private int scoreMoveInDate(LocalDate firstDate, LocalDate secondDate) {
        long days = Math.abs(ChronoUnit.DAYS.between(firstDate, secondDate));
        if (days <= 7) {
            return MOVE_IN_MAX;
        }
        if (days <= 30) {
            return 15;
        }
        if (days <= 60) {
            return 9;
        }
        if (days < 90) {
            return 4;
        }
        return 0;
    }

    private int scoreBaseLifestyle(Set<LifestyleTag> firstTags, Set<LifestyleTag> secondTags) {
        if (firstTags.isEmpty() && secondTags.isEmpty()) {
            return LIFESTYLE_MAX;
        }
        Set<LifestyleTag> union = EnumSet.noneOf(LifestyleTag.class);
        union.addAll(firstTags);
        union.addAll(secondTags);

        int intersectionSize = 0;
        for (LifestyleTag tag : firstTags) {
            if (secondTags.contains(tag)) {
                intersectionSize++;
            }
        }
        return (int) Math.round((double) LIFESTYLE_MAX * intersectionSize / union.size());
    }

    private int countMildConflicts(Set<LifestyleTag> firstTags, Set<LifestyleTag> secondTags) {
        int count = 0;
        if (hasConflict(firstTags, secondTags, LifestyleTag.EARLY_BIRD, LifestyleTag.NIGHT_OWL)) {
            count++;
        }
        if (hasConflict(firstTags, secondTags, LifestyleTag.QUIET, LifestyleTag.SOCIAL)) {
            count++;
        }
        return count;
    }

    private int countSevereConflicts(Set<LifestyleTag> firstTags, Set<LifestyleTag> secondTags) {
        int count = 0;
        if (hasConflict(firstTags, secondTags, LifestyleTag.SMOKER, LifestyleTag.NON_SMOKER)) {
            count++;
        }
        if (hasConflict(firstTags, secondTags, LifestyleTag.PET_FRIENDLY, LifestyleTag.NO_PETS)) {
            count++;
        }
        return count;
    }

    private boolean hasConflict(
            Set<LifestyleTag> firstTags,
            Set<LifestyleTag> secondTags,
            LifestyleTag left,
            LifestyleTag right) {
        boolean forward = firstTags.contains(left)
                && secondTags.contains(right)
                && !firstTags.contains(right)
                && !secondTags.contains(left);
        boolean reverse = firstTags.contains(right)
                && secondTags.contains(left)
                && !firstTags.contains(left)
                && !secondTags.contains(right);
        return forward || reverse;
    }

    private int clamp(int score) {
        return Math.max(0, Math.min(100, score));
    }
}
