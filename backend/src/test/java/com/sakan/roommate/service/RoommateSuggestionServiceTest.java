package com.sakan.roommate.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import com.sakan.common.domain.Currency;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.response.PageResponse;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.domain.LifestyleTag;
import com.sakan.roommate.domain.RoommateProfile;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.RoommateScoreBreakdown;
import com.sakan.roommate.dto.RoommateSuggestionResponse;
import com.sakan.roommate.dto.UpdateRoommateActiveRequest;
import com.sakan.roommate.repository.RoommateProfileRepository;
import com.sakan.roommate.repository.RoommateSuggestionRepository;
import com.sakan.roommate.service.RoommateLocationLookup.CitySummary;
import com.sakan.support.tags.RegressionTest;
import com.sakan.support.tags.UnitTest;

@RegressionTest
@UnitTest
class RoommateSuggestionServiceTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-13T12:00:00Z");
    private static final LocalDate MOVE_IN = LocalDate.of(2027, 2, 1);
    private static final Long CALLER_TENANT_ID = 10L;
    private static final Long CAIRO_CITY_ID = 4L;
    private static final Long ALEX_CITY_ID = 9L;
    private static final AuthenticatedUser CALLER =
            new AuthenticatedUser(CALLER_TENANT_ID, Set.of(AuthenticatedUser.BUYER_TENANT));
    private static final CitySummary CAIRO = new CitySummary(CAIRO_CITY_ID, 1L, "New Cairo");
    private static final CitySummary ALEX = new CitySummary(ALEX_CITY_ID, 2L, "Alexandria");

    private RoommateProfileRepository profileRepository;
    private RoommateSuggestionRepository suggestionRepository;
    private RoommateCompatibilityScorer scorer;
    private RoommateUserLookup userLookup;
    private RoommateLocationLookup locationLookup;
    private Clock clock;
    private RoommateSuggestionServiceImpl service;

    @BeforeEach
    void setUp() {
        profileRepository = mock(RoommateProfileRepository.class);
        suggestionRepository = mock(RoommateSuggestionRepository.class);
        scorer = new RoommateCompatibilityScorer();
        userLookup = mock(RoommateUserLookup.class);
        locationLookup = mock(RoommateLocationLookup.class);
        clock = Clock.fixed(FIXED_NOW, ZoneOffset.UTC);
        service = new RoommateSuggestionServiceImpl(
                profileRepository,
                suggestionRepository,
                scorer,
                userLookup,
                locationLookup,
                clock);
    }

    @Test
    @DisplayName("getSuggestions throws 404 ResourceNotFoundException when caller has no roommate profile")
    void getSuggestions_callerWithoutProfile_throwsNotFound() {
        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getSuggestions(CALLER, 0, 20, null, 0, "en"))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Roommate profile not found");

        verifyNoInteractions(suggestionRepository, userLookup, locationLookup);
    }

    @Test
    @DisplayName("getSuggestions rejects invalid page, size, minScore, and blank/unknown scope with IllegalArgumentException")
    void getSuggestions_invalidQueryParams_throwsIllegalArgument() {
        assertThatThrownBy(() -> service.getSuggestions(CALLER, -1, 20, "city", 0, "en"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getSuggestions(CALLER, 0, 0, "city", 0, "en"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getSuggestions(CALLER, 0, 51, "city", 0, "en"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getSuggestions(CALLER, 0, 20, "city", -1, "en"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getSuggestions(CALLER, 0, 20, "city", 101, "en"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getSuggestions(CALLER, 0, 20, "", 0, "en"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getSuggestions(CALLER, 0, 20, "   ", 0, "en"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getSuggestions(CALLER, 0, 20, "country", 0, "en"))
                .isInstanceOf(IllegalArgumentException.class);

        verifyNoInteractions(profileRepository, suggestionRepository, userLookup, locationLookup);
    }

    @Test
    @DisplayName("getSuggestions defaults null scope to city, pre-filters with cap 500, caches city lookup, and exposes score maxima")
    void getSuggestions_defaultScopeCity_prefiltersByCityWithCap500AndReturnsScoreBreakdownMaxima() {
        RoommateProfile callerProfile = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.TIDY), true, FIXED_NOW);
        RoommateProfile candidate = profile(2L, 20L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.TIDY), true, FIXED_NOW.minusSeconds(60));

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(callerProfile));
        when(suggestionRepository.findCandidateIdsByCity(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 500)))
                .thenReturn(List.of(2L));
        when(suggestionRepository.findAllWithTagsByIdIn(List.of(2L))).thenReturn(List.of(candidate));
        when(userLookup.findEnabledDisplayNames(anyCollection())).thenReturn(Map.of(20L, "sara_m"));
        when(locationLookup.findCity(CAIRO_CITY_ID, "en")).thenReturn(Optional.of(CAIRO));

        PageResponse<RoommateSuggestionResponse> page = service.getSuggestions(CALLER, 0, 20, null, 0, "en");

        assertThat(page.totalElements()).isEqualTo(1);
        assertThat(page.totalPages()).isEqualTo(1);
        assertThat(page.content()).hasSize(1);

        RoommateSuggestionResponse item = page.content().getFirst();
        assertThat(item.profileId()).isEqualTo(2L);
        assertThat(item.tenantId()).isEqualTo(20L);
        assertThat(item.displayName()).isEqualTo("sara_m");
        assertThat(item.cityName()).isEqualTo("New Cairo");

        RoommateScoreBreakdown score = item.score();
        assertThat(score.totalScore()).isEqualTo(100);
        assertThat(score.cityScore()).isEqualTo(35);
        assertThat(score.cityMax()).isEqualTo(35);
        assertThat(score.budgetScore()).isEqualTo(30);
        assertThat(score.budgetMax()).isEqualTo(30);
        assertThat(score.moveInScore()).isEqualTo(20);
        assertThat(score.moveInMax()).isEqualTo(20);
        assertThat(score.lifestyleScore()).isEqualTo(15);
        assertThat(score.lifestyleMax()).isEqualTo(15);
        assertThat(score.conflictPenalty()).isZero();
        assertThat(score.differentCityCapApplied()).isFalse();
        assertThat(score.differentCityCap()).isEqualTo(30);

        verify(suggestionRepository, never()).findCandidateIdsOtherCities(any(), any(), any());
        verify(locationLookup, times(1)).findCity(CAIRO_CITY_ID, "en");
    }

    @Test
    @DisplayName("getSuggestions allows a paused caller (active=false) to view ranked suggestions read-only")
    void getSuggestions_pausedCallerCanStillViewSuggestions() {
        RoommateProfile pausedCaller = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.QUIET), false, FIXED_NOW);
        RoommateProfile candidate = profile(2L, 20L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.QUIET), true, FIXED_NOW);

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(pausedCaller));
        when(suggestionRepository.findCandidateIdsByCity(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 500)))
                .thenReturn(List.of(2L));
        when(suggestionRepository.findAllWithTagsByIdIn(List.of(2L))).thenReturn(List.of(candidate));
        when(userLookup.findEnabledDisplayNames(anyCollection())).thenReturn(Map.of(20L, "omar_k"));
        when(locationLookup.findCity(CAIRO_CITY_ID, "en")).thenReturn(Optional.of(CAIRO));

        PageResponse<RoommateSuggestionResponse> page = service.getSuggestions(CALLER, 0, 20, "city", 0, "en");

        assertThat(page.content()).hasSize(1);
        assertThat(page.content().getFirst().displayName()).isEqualTo("omar_k");
    }

    @Test
    @DisplayName("getSuggestions excludes disabled users (absent from enabled lookup map) before ranking and pagination")
    void getSuggestions_excludesDisabledUsersBeforeRankingAndPagination() {
        RoommateProfile callerProfile = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);
        RoommateProfile enabledCandidate = profile(2L, 20L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);
        RoommateProfile disabledCandidate = profile(3L, 30L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(callerProfile));
        when(suggestionRepository.findCandidateIdsByCity(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 500)))
                .thenReturn(List.of(2L, 3L));
        when(suggestionRepository.findAllWithTagsByIdIn(List.of(2L, 3L)))
                .thenReturn(List.of(enabledCandidate, disabledCandidate));
        // Tenant 30 is disabled -> omitted from enabled display names map
        when(userLookup.findEnabledDisplayNames(anyCollection())).thenReturn(Map.of(20L, "active_user"));
        when(locationLookup.findCity(CAIRO_CITY_ID, "en")).thenReturn(Optional.of(CAIRO));

        PageResponse<RoommateSuggestionResponse> page = service.getSuggestions(CALLER, 0, 20, "city", 0, "en");

        assertThat(page.totalElements()).isEqualTo(1);
        assertThat(page.totalPages()).isEqualTo(1);
        assertThat(page.content()).extracting(RoommateSuggestionResponse::tenantId).containsExactly(20L);
    }

    @Test
    @DisplayName("getSuggestions with scope=all fetches same-city IDs first and fills remaining cap from other cities")
    void getSuggestions_scopeAll_fetchesSameCityFirstAndFillsRemainingUpTo500() {
        RoommateProfile callerProfile = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);
        RoommateProfile sameCity = profile(2L, 20L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);
        RoommateProfile otherCity = profile(3L, 30L, ALEX_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(callerProfile));
        when(suggestionRepository.findCandidateIdsByCity(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 500)))
                .thenReturn(List.of(2L));
        when(suggestionRepository.findCandidateIdsOtherCities(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 499)))
                .thenReturn(List.of(3L));
        when(suggestionRepository.findAllWithTagsByIdIn(List.of(2L, 3L)))
                .thenReturn(List.of(sameCity, otherCity));
        when(userLookup.findEnabledDisplayNames(anyCollection()))
                .thenReturn(Map.of(20L, "cairo_user", 30L, "alex_user"));
        when(locationLookup.findCity(CAIRO_CITY_ID, "en")).thenReturn(Optional.of(CAIRO));
        when(locationLookup.findCity(ALEX_CITY_ID, "en")).thenReturn(Optional.of(ALEX));

        PageResponse<RoommateSuggestionResponse> page = service.getSuggestions(CALLER, 0, 20, "ALL", 0, "en");

        assertThat(page.totalElements()).isEqualTo(2);
        assertThat(page.content()).extracting(RoommateSuggestionResponse::profileId).containsExactly(2L, 3L);
        assertThat(page.content().get(0).score().differentCityCapApplied()).isFalse();
        assertThat(page.content().get(1).score().differentCityCapApplied()).isTrue();
        assertThat(page.content().get(1).score().totalScore()).isLessThanOrEqualTo(30);
    }

    @Test
    @DisplayName("getSuggestions with scope=all and minScore > 30 short-circuits to same-city query only")
    void getSuggestions_scopeAllWithMinScoreAbove30_shortCircuitsToSameCityOnly() {
        RoommateProfile callerProfile = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(callerProfile));
        when(suggestionRepository.findCandidateIdsByCity(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 500)))
                .thenReturn(List.of());

        PageResponse<RoommateSuggestionResponse> page = service.getSuggestions(CALLER, 0, 20, "all", 31, "en");

        assertThat(page.content()).isEmpty();
        assertThat(page.totalElements()).isZero();
        verify(suggestionRepository, never()).findCandidateIdsOtherCities(any(), any(), any());
    }

    @Test
    @DisplayName("getSuggestions short-circuits immediately when Step 1 returns no candidate IDs")
    void getSuggestions_emptyCandidateIds_shortCircuitsBeforeBatchFetchAndLookups() {
        RoommateProfile callerProfile = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(), true, FIXED_NOW);

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(callerProfile));
        when(suggestionRepository.findCandidateIdsByCity(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 500)))
                .thenReturn(List.of());

        PageResponse<RoommateSuggestionResponse> page = service.getSuggestions(CALLER, 0, 20, "city", 0, "en");

        assertThat(page.content()).isEmpty();
        assertThat(page.totalElements()).isZero();
        assertThat(page.totalPages()).isZero();
        verify(suggestionRepository, never()).findAllWithTagsByIdIn(anyCollection());
        verifyNoInteractions(userLookup, locationLookup);
    }

    @Test
    @DisplayName("getSuggestions ranks deterministically (totalScore DESC, cityScore DESC, updatedAt DESC, profileId ASC) and handles out-of-range/overflow page safely")
    void getSuggestions_ranksDeterministicallyAndAppliesMinScoreAndSafePagination() {
        RoommateProfile callerProfile = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);

        // Identical score (100), newer updatedAt wins; same updatedAt -> lower profileId wins
        RoommateProfile newer = profile(5L, 50L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW);
        RoommateProfile olderLowId = profile(2L, 20L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW.minusSeconds(100));
        RoommateProfile olderHighId = profile(8L, 80L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, FIXED_NOW.minusSeconds(100));
        // Lower score (different move-in by 120 days -> 80)
        RoommateProfile lowerScore = profile(3L, 30L, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN.plusDays(120), Set.of(LifestyleTag.TIDY), true, FIXED_NOW);

        List<Long> ids = List.of(8L, 3L, 2L, 5L);
        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(callerProfile));
        when(suggestionRepository.findCandidateIdsByCity(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 500)))
                .thenReturn(ids);
        when(suggestionRepository.findAllWithTagsByIdIn(ids))
                .thenReturn(List.of(olderHighId, lowerScore, olderLowId, newer));
        when(userLookup.findEnabledDisplayNames(anyCollection()))
                .thenReturn(Map.of(50L, "u50", 20L, "u20", 80L, "u80", 30L, "u30"));
        when(locationLookup.findCity(CAIRO_CITY_ID, "en")).thenReturn(Optional.of(CAIRO));

        PageResponse<RoommateSuggestionResponse> page0 = service.getSuggestions(CALLER, 0, 2, "city", 0, "en");
        assertThat(page0.totalElements()).isEqualTo(4);
        assertThat(page0.totalPages()).isEqualTo(2);
        assertThat(page0.content()).extracting(RoommateSuggestionResponse::profileId).containsExactly(5L, 2L);

        PageResponse<RoommateSuggestionResponse> page1 = service.getSuggestions(CALLER, 1, 2, "city", 0, "en");
        assertThat(page1.content()).extracting(RoommateSuggestionResponse::profileId).containsExactly(8L, 3L);

        // minScore filter drops lowerScore (80)
        PageResponse<RoommateSuggestionResponse> highOnly = service.getSuggestions(CALLER, 0, 20, "city", 90, "en");
        assertThat(highOnly.totalElements()).isEqualTo(3);
        assertThat(highOnly.content()).extracting(RoommateSuggestionResponse::profileId).containsExactly(5L, 2L, 8L);

        // Huge page number does not overflow int offset
        PageResponse<RoommateSuggestionResponse> overflowPage =
                service.getSuggestions(CALLER, 100_000_000, 50, "city", 0, "en");
        assertThat(overflowPage.content()).isEmpty();
        assertThat(overflowPage.totalElements()).isEqualTo(4);
        assertThat(overflowPage.totalPages()).isEqualTo(1);
    }

    @Test
    @DisplayName("setMyProfileActive executes targeted updateActiveById when value changes and returns updated profile")
    void setMyProfileActive_whenValueChanges_updatesActiveAndUpdatedAtViaTargetedQuery() {
        Instant earlier = FIXED_NOW.minusSeconds(3600);
        RoommateProfile existing = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.QUIET), true, earlier);

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(existing));
        when(suggestionRepository.updateActiveById(1L, false, FIXED_NOW)).thenReturn(1);
        when(locationLookup.findCity(CAIRO_CITY_ID, "en")).thenReturn(Optional.of(CAIRO));

        RoommateProfileResponse response = service.setMyProfileActive(
                new UpdateRoommateActiveRequest(false), CALLER, "en");

        assertThat(response.active()).isFalse();
        assertThat(response.updatedAt()).isEqualTo(FIXED_NOW);
        assertThat(response.lifestyleTags()).containsExactlyInAnyOrder(LifestyleTag.NON_SMOKER, LifestyleTag.QUIET);
        assertThat(response.cityName()).isEqualTo("New Cairo");

        verify(suggestionRepository).updateActiveById(1L, false, FIXED_NOW);
        verify(profileRepository, never()).save(any());
    }

    @Test
    @DisplayName("setMyProfileActive is an idempotent no-op when active already matches and does not bump updatedAt")
    void setMyProfileActive_whenAlreadySameValue_isIdempotentNoOpWithoutBumpingUpdatedAt() {
        Instant earlier = FIXED_NOW.minusSeconds(3600);
        RoommateProfile existing = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.TIDY), true, earlier);

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(existing));
        when(locationLookup.findCity(CAIRO_CITY_ID, "en")).thenReturn(Optional.of(CAIRO));

        RoommateProfileResponse response = service.setMyProfileActive(
                new UpdateRoommateActiveRequest(true), CALLER, "en");

        assertThat(response.active()).isTrue();
        assertThat(response.updatedAt()).isEqualTo(earlier);
        verify(suggestionRepository, never()).updateActiveById(any(), any(Boolean.class), any());
        verify(profileRepository, never()).save(any());
    }

    @Test
    @DisplayName("setMyProfileActive throws 404 ResourceNotFoundException when caller has no profile")
    void setMyProfileActive_whenCallerHasNoProfile_throwsNotFound() {
        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.setMyProfileActive(new UpdateRoommateActiveRequest(false), CALLER, "en"))
                .isInstanceOf(ResourceNotFoundException.class);

        verifyNoInteractions(suggestionRepository, locationLookup);
    }

    @Test
    @DisplayName("Performance sanity check: pre-filtered pool from 1,000 profiles ranks and paginates cleanly (logs elapsed ms only)")
    void getSuggestions_performanceSanityCheck_1000ProfilesLogsElapsedMs() {
        RoommateProfile callerProfile = profile(1L, CALLER_TENANT_ID, CAIRO_CITY_ID,
                "6000.00", "9000.00", MOVE_IN, Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.TIDY), true, FIXED_NOW);

        List<RoommateProfile> all1000 = new java.util.ArrayList<>(1000);
        for (int i = 0; i < 1000; i++) {
            long id = 1000L + i;
            long tenantId = 2000L + i;
            all1000.add(profile(
                    id,
                    tenantId,
                    CAIRO_CITY_ID,
                    String.valueOf(5000 + (i % 50) * 100),
                    String.valueOf(8000 + (i % 50) * 100),
                    MOVE_IN.plusDays(i % 90),
                    i % 2 == 0 ? Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.TIDY) : Set.of(LifestyleTag.QUIET),
                    true,
                    FIXED_NOW.minusSeconds(i)));
        }
        List<Long> capped500Ids = all1000.stream().limit(500).map(RoommateProfile::getId).toList();
        List<RoommateProfile> capped500 = all1000.subList(0, 500);
        Map<Long, String> displayNames = new java.util.HashMap<>(500);
        for (RoommateProfile p : capped500) {
            displayNames.put(p.getTenantId(), "tenant_" + p.getTenantId());
        }

        when(profileRepository.findByTenantId(CALLER_TENANT_ID)).thenReturn(Optional.of(callerProfile));
        when(suggestionRepository.findCandidateIdsByCity(CALLER_TENANT_ID, CAIRO_CITY_ID, PageRequest.of(0, 500)))
                .thenReturn(capped500Ids);
        when(suggestionRepository.findAllWithTagsByIdIn(capped500Ids)).thenReturn(capped500);
        when(userLookup.findEnabledDisplayNames(anyCollection())).thenReturn(displayNames);
        when(locationLookup.findCity(CAIRO_CITY_ID, "en")).thenReturn(Optional.of(CAIRO));

        long startNanos = System.nanoTime();
        PageResponse<RoommateSuggestionResponse> page = service.getSuggestions(CALLER, 0, 20, "city", 0, "en");
        double elapsedMs = (System.nanoTime() - startNanos) / 1_000_000.0;
        System.out.printf("[SCRUM-333 perf sanity] 1,000 profiles -> 500 capped -> ranked & paged in %.2f ms%n", elapsedMs);

        assertThat(page.totalElements()).isEqualTo(500);
        assertThat(page.totalPages()).isEqualTo(25);
        assertThat(page.content()).hasSize(20);
        // Verify non-increasing totalScore across returned page
        for (int i = 1; i < page.content().size(); i++) {
            assertThat(page.content().get(i - 1).score().totalScore())
                    .isGreaterThanOrEqualTo(page.content().get(i).score().totalScore());
        }
    }

    private static RoommateProfile profile(
            Long id,
            Long tenantId,
            Long cityId,
            String budgetMin,
            String budgetMax,
            LocalDate moveInDate,
            Set<LifestyleTag> tags,
            boolean active,
            Instant updatedAt) {
        RoommateProfile profile = RoommateProfile.create(
                tenantId,
                cityId,
                new BigDecimal(budgetMin),
                new BigDecimal(budgetMax),
                Currency.EGP,
                moveInDate,
                tags,
                "Bio for tenant " + tenantId,
                updatedAt);
        ReflectionTestUtils.setField(profile, "id", id);
        if (!active) {
            profile.update(
                    cityId,
                    new BigDecimal(budgetMin),
                    new BigDecimal(budgetMax),
                    Currency.EGP,
                    moveInDate,
                    Set.copyOf(tags),
                    "Bio for tenant " + tenantId,
                    false,
                    updatedAt);
        }
        return profile;
    }
}
