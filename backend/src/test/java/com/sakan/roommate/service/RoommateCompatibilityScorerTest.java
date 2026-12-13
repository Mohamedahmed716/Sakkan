package com.sakan.roommate.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.sakan.common.domain.Currency;
import com.sakan.roommate.domain.LifestyleTag;
import com.sakan.roommate.domain.RoommateProfile;
import com.sakan.roommate.dto.CompatibilityScoreResult;
import com.sakan.support.tags.RegressionTest;
import com.sakan.support.tags.UnitTest;

@UnitTest
class RoommateCompatibilityScorerTest {

    private static final Instant NOW = Instant.parse("2026-12-13T10:00:00Z");
    private static final LocalDate BASE_DATE = LocalDate.of(2027, 1, 15);
    private static final Long CAIRO_CITY_ID = 4L;
    private static final Long ALEX_CITY_ID = 7L;

    private final RoommateCompatibilityScorer scorer = new RoommateCompatibilityScorer();

    private RoommateProfile profile(
            long tenantId,
            long cityId,
            String min,
            String max,
            Currency currency,
            LocalDate moveInDate,
            Set<LifestyleTag> tags) {
        return RoommateProfile.create(
                tenantId,
                cityId,
                new BigDecimal(min),
                new BigDecimal(max),
                currency,
                moveInDate,
                tags,
                null,
                NOW);
    }

    @Test
    @DisplayName("Null profile arguments are rejected with IllegalArgumentException")
    void rejectsNullProfiles() {
        RoommateProfile valid = profile(1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of());

        assertThatThrownBy(() -> scorer.score(null, valid))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> scorer.score(valid, null))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> scorer.score(null, null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest(name = "Contradictory pair {0} + {1} rejected on single profile")
    @CsvSource({
            "SMOKER, NON_SMOKER",
            "PET_FRIENDLY, NO_PETS",
            "EARLY_BIRD, NIGHT_OWL",
            "QUIET, SOCIAL"
    })
    @DisplayName("Single profile cannot combine mutually exclusive lifestyle tags")
    void rejectsContradictoryTagsOnSingleProfile(LifestyleTag firstTag, LifestyleTag secondTag) {
        assertThatThrownBy(() -> profile(
                1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of(firstTag, secondTag)))
                .isInstanceOf(IllegalArgumentException.class);

        RoommateProfile existing = profile(
                1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of(firstTag));
        assertThatThrownBy(() -> existing.update(
                CAIRO_CITY_ID,
                new BigDecimal("5000"),
                new BigDecimal("8000"),
                Currency.EGP,
                BASE_DATE,
                Set.of(firstTag, secondTag),
                "bio",
                true,
                NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @RegressionTest
    @DisplayName("Identical profiles with populated or empty tags score 100 with zero penalty and no city cap")
    void identicalProfiles() {
        Set<LifestyleTag> tags = Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.QUIET, LifestyleTag.TIDY);
        RoommateProfile firstPopulated = profile(1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, tags);
        RoommateProfile secondPopulated = profile(2L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, tags);

        CompatibilityScoreResult populatedResult = scorer.score(firstPopulated, secondPopulated);
        assertThat(populatedResult).isEqualTo(new CompatibilityScoreResult(100, 35, 30, 20, 15, 0, false));

        RoommateProfile firstEmpty = profile(3L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of());
        RoommateProfile secondEmpty = profile(4L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of());

        CompatibilityScoreResult emptyResult = scorer.score(firstEmpty, secondEmpty);
        assertThat(emptyResult).isEqualTo(new CompatibilityScoreResult(100, 35, 30, 20, 15, 0, false));
    }

    @Test
    @RegressionTest
    @DisplayName("Different cities cap scores proportionally into the 0..30 lowest tier")
    void differentCitiesLowestTier() {
        Set<LifestyleTag> tags = Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.QUIET, LifestyleTag.TIDY);
        RoommateProfile cairo = profile(1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, tags);
        RoommateProfile alexIdentical = profile(2L, ALEX_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, tags);

        CompatibilityScoreResult identicalOther = scorer.score(cairo, alexIdentical);
        assertThat(identicalOther).isEqualTo(new CompatibilityScoreResult(30, 0, 30, 20, 15, 0, true));

        RoommateProfile alexPartial = profile(
                3L, ALEX_CITY_ID, "6500", "9500", Currency.EGP, BASE_DATE.plusDays(30), Set.of(LifestyleTag.TIDY));
        CompatibilityScoreResult partialOther = scorer.score(cairo, alexPartial);
        assertThat(partialOther.differentCityCapApplied()).isTrue();
        assertThat(partialOther.cityScore()).isZero();
        assertThat(partialOther.totalScore()).isGreaterThan(0).isLessThan(30);

        RoommateProfile alexIncompatible = profile(
                4L, ALEX_CITY_ID, "20000", "25000", Currency.EGP, BASE_DATE.plusDays(120), Set.of(LifestyleTag.SOCIAL));
        CompatibilityScoreResult incompatibleOther = scorer.score(cairo, alexIncompatible);
        assertThat(incompatibleOther).isEqualTo(new CompatibilityScoreResult(0, 0, 0, 0, 0, 0, true));

        RoommateProfile smokerCairo = profile(
                5L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.SMOKER, LifestyleTag.QUIET, LifestyleTag.TIDY));
        RoommateProfile nonSmokerAlex = profile(
                6L, ALEX_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.QUIET, LifestyleTag.TIDY));
        CompatibilityScoreResult differentCitySevere = scorer.score(smokerCairo, nonSmokerAlex);
        assertThat(differentCitySevere).isEqualTo(new CompatibilityScoreResult(18, 0, 30, 20, 8, 20, true));
    }

    @Test
    @DisplayName("Budget scoring handles exact, point, partial overlap, touching, gap tiers, and EGP/USD conversion")
    void budgetScoringBoundariesAndCurrencyConversion() {
        assertBudgetScore("5000", "8000", Currency.EGP, "5000", "8000", Currency.EGP, 30);
        assertBudgetScore("6000", "6000", Currency.EGP, "6000", "6000", Currency.EGP, 30);
        assertBudgetScore("6000", "6000", Currency.EGP, "5000", "8000", Currency.EGP, 20);
        assertBudgetScore("4000", "8000", Currency.EGP, "6000", "10000", Currency.EGP, 23);
        assertBudgetScore("4000", "6000", Currency.EGP, "6000", "8000", Currency.EGP, 20);

        // Zero-overlap gap tiers with avgMid = 1000 for exact boundary checks (10%, 25%, 50%).
        assertBudgetScore("900", "960", Currency.EGP, "1040", "1100", Currency.EGP, 14);
        assertBudgetScore("850", "950", Currency.EGP, "1050", "1150", Currency.EGP, 14);
        assertBudgetScore("850", "949", Currency.EGP, "1050", "1151", Currency.EGP, 9);
        assertBudgetScore("775", "875", Currency.EGP, "1125", "1225", Currency.EGP, 9);
        assertBudgetScore("775", "874", Currency.EGP, "1125", "1226", Currency.EGP, 4);
        assertBudgetScore("650", "750", Currency.EGP, "1250", "1350", Currency.EGP, 4);
        assertBudgetScore("650", "749", Currency.EGP, "1250", "1351", Currency.EGP, 0);

        assertBudgetScore("5000", "8000", Currency.EGP, "100", "160", Currency.USD, 30);
    }

    @ParameterizedTest(name = "Move-in delta {0} days -> score {1}")
    @CsvSource({
            "0, 20",
            "7, 20",
            "8, 15",
            "30, 15",
            "31, 9",
            "60, 9",
            "61, 4",
            "89, 4",
            "90, 0",
            "180, 0"
    })
    @DisplayName("Move-in date scoring follows exact day-delta thresholds")
    void moveInDateBoundaries(long deltaDays, int expectedMoveInScore) {
        RoommateProfile first = profile(1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of());
        RoommateProfile second = profile(
                2L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE.plusDays(deltaDays), Set.of());

        CompatibilityScoreResult result = scorer.score(first, second);
        assertThat(result.moveInScore()).isEqualTo(expectedMoveInScore);
    }

    @Test
    @DisplayName("Lifestyle scoring handles empty tag sets and mild conflicts")
    void lifestyleEmptyAndMildConflicts() {
        RoommateProfile emptyA = profile(1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of());
        RoommateProfile emptyB = profile(2L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of());
        CompatibilityScoreResult bothEmpty = scorer.score(emptyA, emptyB);
        assertThat(bothEmpty.lifestyleScore()).isEqualTo(15);
        assertThat(bothEmpty.conflictPenalty()).isZero();

        RoommateProfile populated = profile(
                3L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of(LifestyleTag.TIDY));
        CompatibilityScoreResult oneEmpty = scorer.score(emptyA, populated);
        assertThat(oneEmpty.lifestyleScore()).isZero();
        assertThat(oneEmpty.conflictPenalty()).isZero();

        RoommateProfile earlyBird = profile(
                4L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.EARLY_BIRD, LifestyleTag.QUIET, LifestyleTag.TIDY));
        RoommateProfile nightOwl = profile(
                5L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.NIGHT_OWL, LifestyleTag.QUIET, LifestyleTag.TIDY));
        CompatibilityScoreResult mildResult = scorer.score(earlyBird, nightOwl);
        assertThat(mildResult).isEqualTo(new CompatibilityScoreResult(90, 35, 30, 20, 5, 0, false));

        RoommateProfile doubleMildA = profile(
                6L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.EARLY_BIRD, LifestyleTag.QUIET));
        RoommateProfile doubleMildB = profile(
                7L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.NIGHT_OWL, LifestyleTag.SOCIAL));
        CompatibilityScoreResult doubleMildResult = scorer.score(doubleMildA, doubleMildB);
        assertThat(doubleMildResult.lifestyleScore()).isZero();
        assertThat(doubleMildResult.conflictPenalty()).isZero();
    }

    @Test
    @RegressionTest
    @DisplayName("Severe lifestyle conflicts apply -20 penalties each and clamp floor at 0")
    void severeLifestyleConflictPenalty() {
        RoommateProfile smokerShared = profile(
                1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.SMOKER, LifestyleTag.QUIET, LifestyleTag.TIDY));
        RoommateProfile nonSmokerShared = profile(
                2L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.QUIET, LifestyleTag.TIDY));
        assertThat(scorer.score(smokerShared, nonSmokerShared))
                .isEqualTo(new CompatibilityScoreResult(73, 35, 30, 20, 8, 20, false));

        RoommateProfile petFriendly = profile(
                3L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of(LifestyleTag.PET_FRIENDLY));
        RoommateProfile noPets = profile(
                4L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of(LifestyleTag.NO_PETS));
        assertThat(scorer.score(petFriendly, noPets))
                .isEqualTo(new CompatibilityScoreResult(65, 35, 30, 20, 0, 20, false));

        RoommateProfile bothSevereA = profile(
                5L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.SMOKER, LifestyleTag.PET_FRIENDLY));
        RoommateProfile bothSevereB = profile(
                6L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.NO_PETS));
        assertThat(scorer.score(bothSevereA, bothSevereB))
                .isEqualTo(new CompatibilityScoreResult(45, 35, 30, 20, 0, 40, false));

        RoommateProfile lowBudgetFarDateA = profile(
                7L, CAIRO_CITY_ID, "1000", "1200", Currency.EGP, BASE_DATE,
                Set.of(LifestyleTag.SMOKER, LifestyleTag.PET_FRIENDLY));
        RoommateProfile lowBudgetFarDateB = profile(
                8L, CAIRO_CITY_ID, "9000", "10000", Currency.EGP, BASE_DATE.plusDays(120),
                Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.NO_PETS));
        CompatibilityScoreResult floorClamped = scorer.score(lowBudgetFarDateA, lowBudgetFarDateB);
        assertThat(floorClamped).isEqualTo(new CompatibilityScoreResult(0, 35, 0, 0, 0, 40, false));
    }

    @Test
    @RegressionTest
    @DisplayName("Scoring is symmetric and always bounded within [0, 100] across a diverse profile matrix")
    void alwaysWithin0To100() {
        List<RoommateProfile> profiles = List.of(
                profile(1L, CAIRO_CITY_ID, "5000", "8000", Currency.EGP, BASE_DATE, Set.of()),
                profile(2L, CAIRO_CITY_ID, "100", "160", Currency.USD, BASE_DATE.plusDays(5),
                        Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.EARLY_BIRD, LifestyleTag.QUIET, LifestyleTag.TIDY)),
                profile(3L, CAIRO_CITY_ID, "6000", "6000", Currency.EGP, BASE_DATE.plusDays(25),
                        Set.of(LifestyleTag.SMOKER, LifestyleTag.NIGHT_OWL, LifestyleTag.SOCIAL, LifestyleTag.NO_PETS)),
                profile(4L, ALEX_CITY_ID, "1000", "2000", Currency.EGP, BASE_DATE.plusDays(75),
                        Set.of(LifestyleTag.PET_FRIENDLY, LifestyleTag.STUDIOUS, LifestyleTag.WORK_FROM_HOME)),
                profile(5L, ALEX_CITY_ID, "400", "600", Currency.USD, BASE_DATE.plusDays(120),
                        Set.of(LifestyleTag.SMOKER, LifestyleTag.PET_FRIENDLY, LifestyleTag.GUESTS_OK)),
                profile(6L, CAIRO_CITY_ID, "8500", "9500", Currency.EGP, BASE_DATE.minusDays(45),
                        Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.NO_PETS, LifestyleTag.WORK_FROM_HOME))
        );

        for (RoommateProfile first : profiles) {
            for (RoommateProfile second : profiles) {
                CompatibilityScoreResult ab = scorer.score(first, second);
                CompatibilityScoreResult ba = scorer.score(second, first);

                assertThat(ab).isEqualTo(ba);
                assertThat(ab.totalScore()).isBetween(0, 100);
                assertThat(ab.cityScore()).isIn(0, 35);
                assertThat(ab.budgetScore()).isBetween(0, 30);
                assertThat(ab.moveInScore()).isBetween(0, 20);
                assertThat(ab.lifestyleScore()).isBetween(0, 15);
                assertThat(ab.conflictPenalty()).isIn(0, 20, 40);
                if (!first.getCityId().equals(second.getCityId())) {
                    assertThat(ab.differentCityCapApplied()).isTrue();
                    assertThat(ab.totalScore()).isLessThanOrEqualTo(30);
                } else {
                    assertThat(ab.differentCityCapApplied()).isFalse();
                }
            }
        }
    }

    private void assertBudgetScore(
            String minA,
            String maxA,
            Currency currencyA,
            String minB,
            String maxB,
            Currency currencyB,
            int expectedBudgetScore) {
        RoommateProfile first = profile(1L, CAIRO_CITY_ID, minA, maxA, currencyA, BASE_DATE, Set.of());
        RoommateProfile second = profile(2L, CAIRO_CITY_ID, minB, maxB, currencyB, BASE_DATE, Set.of());

        CompatibilityScoreResult result = scorer.score(first, second);
        assertThat(result.budgetScore()).isEqualTo(expectedBudgetScore);
    }
}
