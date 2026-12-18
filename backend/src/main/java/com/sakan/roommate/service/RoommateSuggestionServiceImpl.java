package com.sakan.roommate.service;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.response.PageResponse;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.domain.RoommateProfile;
import com.sakan.roommate.dto.CompatibilityScoreResult;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.RoommateScoreBreakdown;
import com.sakan.roommate.dto.RoommateSuggestionResponse;
import com.sakan.roommate.dto.SuggestionScope;
import com.sakan.roommate.dto.UpdateRoommateActiveRequest;
import com.sakan.roommate.repository.RoommateProfileRepository;
import com.sakan.roommate.repository.RoommateSuggestionRepository;
import com.sakan.roommate.service.RoommateLocationLookup.CitySummary;

@Service
public class RoommateSuggestionServiceImpl implements RoommateSuggestionService {

    public static final int MAX_PAGE_SIZE = 50;
    public static final int CANDIDATE_CAP = 500;

    private static final Comparator<ScoredCandidate> RANKING_ORDER = Comparator
            .comparingInt((ScoredCandidate c) -> c.score().totalScore()).reversed()
            .thenComparing(Comparator.comparingInt((ScoredCandidate c) -> c.score().cityScore()).reversed())
            .thenComparing(Comparator.comparing((ScoredCandidate c) -> c.profile().getUpdatedAt()).reversed())
            .thenComparing(c -> c.profile().getId());

    private final RoommateProfileRepository profileRepository;
    private final RoommateSuggestionRepository suggestionRepository;
    private final RoommateCompatibilityScorer scorer;
    private final RoommateUserLookup userLookup;
    private final RoommateLocationLookup locationLookup;
    private final Clock clock;

    public RoommateSuggestionServiceImpl(
            RoommateProfileRepository profileRepository,
            RoommateSuggestionRepository suggestionRepository,
            RoommateCompatibilityScorer scorer,
            RoommateUserLookup userLookup,
            RoommateLocationLookup locationLookup,
            Clock clock) {
        this.profileRepository = profileRepository;
        this.suggestionRepository = suggestionRepository;
        this.scorer = scorer;
        this.userLookup = userLookup;
        this.locationLookup = locationLookup;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<RoommateSuggestionResponse> getSuggestions(
            AuthenticatedUser actor,
            int page,
            int size,
            String scopeRaw,
            int minScore,
            String acceptLanguage) {
        validateQueryParams(page, size, minScore);
        SuggestionScope scope = SuggestionScope.fromRaw(scopeRaw);

        RoommateProfile callerProfile = profileRepository.findByTenantId(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Roommate profile not found"));

        List<Long> candidateIds = fetchBoundedCandidateIds(callerProfile, scope, minScore);
        if (candidateIds.isEmpty()) {
            return new PageResponse<>(List.of(), page, size, 0, 0);
        }

        List<RoommateProfile> candidates = suggestionRepository.findAllWithTagsByIdIn(candidateIds);
        if (candidates.isEmpty()) {
            return new PageResponse<>(List.of(), page, size, 0, 0);
        }

        Set<Long> tenantIds = new LinkedHashSet<>(candidates.size());
        for (RoommateProfile candidate : candidates) {
            tenantIds.add(candidate.getTenantId());
        }
        Map<Long, String> enabledDisplayNames = userLookup.findEnabledDisplayNames(tenantIds);

        List<ScoredCandidate> ranked = new ArrayList<>();
        for (RoommateProfile candidate : candidates) {
            String displayName = enabledDisplayNames.get(candidate.getTenantId());
            if (displayName == null) {
                continue;
            }
            CompatibilityScoreResult score = scorer.score(callerProfile, candidate);
            if (score.totalScore() >= minScore) {
                ranked.add(new ScoredCandidate(candidate, displayName, score));
            }
        }
        ranked.sort(RANKING_ORDER);

        int totalElements = ranked.size();
        int totalPages = totalElements == 0 ? 0 : (int) Math.ceil((double) totalElements / size);
        long offset = (long) page * size;
        if (offset >= totalElements) {
            return new PageResponse<>(List.of(), page, size, totalElements, totalPages);
        }

        int fromIndex = (int) offset;
        int toIndex = (int) Math.min(offset + size, totalElements);
        List<ScoredCandidate> pageSlice = ranked.subList(fromIndex, toIndex);

        Map<Long, Optional<String>> cityNameCache = new HashMap<>();
        List<RoommateSuggestionResponse> content = new ArrayList<>(pageSlice.size());
        for (ScoredCandidate entry : pageSlice) {
            RoommateProfile candidate = entry.profile();
            String cityName = resolveCityName(candidate.getCityId(), acceptLanguage, cityNameCache);
            content.add(new RoommateSuggestionResponse(
                    candidate.getId(),
                    candidate.getTenantId(),
                    entry.displayName(),
                    candidate.getCityId(),
                    cityName,
                    candidate.getBudgetMin(),
                    candidate.getBudgetMax(),
                    candidate.getBudgetCurrency(),
                    candidate.getMoveInDate(),
                    candidate.getLifestyleTags(),
                    candidate.getBio(),
                    candidate.getUpdatedAt(),
                    RoommateScoreBreakdown.from(entry.score())));
        }

        return new PageResponse<>(content, page, size, totalElements, totalPages);
    }

    @Override
    @Transactional
    public RoommateProfileResponse setMyProfileActive(
            UpdateRoommateActiveRequest request,
            AuthenticatedUser actor,
            String acceptLanguage) {
        if (request == null || request.active() == null) {
            throw new IllegalArgumentException("active is required");
        }
        RoommateProfile profile = profileRepository.findByTenantId(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Roommate profile not found"));

        boolean targetActive = request.active();
        Instant effectiveUpdatedAt = profile.getUpdatedAt();
        if (profile.isActive() != targetActive) {
            Instant now = Instant.now(clock);
            suggestionRepository.updateActiveById(profile.getId(), targetActive, now);
            effectiveUpdatedAt = now;
        }

        CitySummary city = locationLookup.findCity(profile.getCityId(), acceptLanguage)
                .orElse(new CitySummary(profile.getCityId(), null, null));

        return new RoommateProfileResponse(
                profile.getId(),
                profile.getTenantId(),
                profile.getCityId(),
                city.governorateId(),
                city.cityName(),
                profile.getBudgetMin(),
                profile.getBudgetMax(),
                profile.getBudgetCurrency(),
                profile.getMoveInDate(),
                profile.getLifestyleTags(),
                profile.getBio(),
                targetActive,
                profile.getCreatedAt(),
                effectiveUpdatedAt);
    }

    private List<Long> fetchBoundedCandidateIds(
            RoommateProfile callerProfile,
            SuggestionScope scope,
            int minScore) {
        List<Long> ids = new ArrayList<>(suggestionRepository.findCandidateIdsByCity(
                callerProfile.getTenantId(),
                callerProfile.getCityId(),
                PageRequest.of(0, CANDIDATE_CAP)));

        boolean includeOtherCities = scope == SuggestionScope.ALL
                && minScore <= RoommateCompatibilityScorer.DIFFERENT_CITY_CAP
                && ids.size() < CANDIDATE_CAP;
        if (includeOtherCities) {
            int remaining = CANDIDATE_CAP - ids.size();
            ids.addAll(suggestionRepository.findCandidateIdsOtherCities(
                    callerProfile.getTenantId(),
                    callerProfile.getCityId(),
                    PageRequest.of(0, remaining)));
        }
        return ids;
    }

    private String resolveCityName(
            Long cityId,
            String acceptLanguage,
            Map<Long, Optional<String>> cache) {
        if (cache.containsKey(cityId)) {
            return cache.get(cityId).orElse(null);
        }
        Optional<String> resolved = locationLookup.findCity(cityId, acceptLanguage)
                .map(CitySummary::cityName);
        cache.put(cityId, resolved);
        return resolved.orElse(null);
    }

    private static void validateQueryParams(int page, int size, int minScore) {
        if (page < 0) {
            throw new IllegalArgumentException("page must be greater than or equal to 0");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new IllegalArgumentException("size must be between 1 and " + MAX_PAGE_SIZE);
        }
        if (minScore < 0 || minScore > 100) {
            throw new IllegalArgumentException("minScore must be between 0 and 100");
        }
    }

    private record ScoredCandidate(
            RoommateProfile profile,
            String displayName,
            CompatibilityScoreResult score) {
    }
}
