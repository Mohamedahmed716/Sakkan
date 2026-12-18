package com.sakan.roommate.service;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.exception.RoommateProfileConflictException;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.domain.LifestyleTag;
import com.sakan.roommate.domain.RoommateProfile;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.UpsertRoommateProfileRequest;
import com.sakan.roommate.repository.RoommateProfileRepository;
import com.sakan.roommate.service.RoommateLocationLookup.CitySummary;

@Service
public class RoommateProfileServiceImpl implements RoommateProfileService {

    private final RoommateProfileRepository roommateProfileRepository;
    private final RoommateLocationLookup roommateLocationLookup;
    private final Clock clock;

    public RoommateProfileServiceImpl(
            RoommateProfileRepository roommateProfileRepository,
            RoommateLocationLookup roommateLocationLookup,
            Clock clock) {
        this.roommateProfileRepository = roommateProfileRepository;
        this.roommateLocationLookup = roommateLocationLookup;
        this.clock = clock;
    }

    @Override
    @Transactional
    public RoommateProfileResponse createProfile(
            UpsertRoommateProfileRequest request,
            AuthenticatedUser actor,
            String acceptLanguage) {
        if (roommateProfileRepository.existsByTenantId(actor.id())) {
            throw new RoommateProfileConflictException("Roommate profile already exists for this tenant");
        }

        ValidatedInput validated = validateRequest(request, acceptLanguage);
        Instant now = Instant.now(clock);
        RoommateProfile profile = RoommateProfile.create(
                actor.id(),
                validated.city().cityId(),
                request.budgetMin(),
                request.budgetMax(),
                request.budgetCurrency(),
                request.moveInDate(),
                validated.tags(),
                request.bio(),
                now);

        RoommateProfile saved;
        try {
            // Translate unique(tenant_id) violation from concurrent POSTs into 409 Conflict.
            saved = roommateProfileRepository.saveAndFlush(profile);
        } catch (DataIntegrityViolationException ex) {
            throw new RoommateProfileConflictException("Roommate profile already exists for this tenant");
        }

        return toResponse(saved, validated.city());
    }

    @Override
    @Transactional(readOnly = true)
    public RoommateProfileResponse getMyProfile(AuthenticatedUser actor, String acceptLanguage) {
        RoommateProfile profile = roommateProfileRepository.findByTenantId(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Roommate profile not found"));

        CitySummary city = roommateLocationLookup.findCity(profile.getCityId(), acceptLanguage)
                .orElse(new CitySummary(profile.getCityId(), null, null));

        return toResponse(profile, city);
    }

    @Override
    @Transactional
    public RoommateProfileResponse updateMyProfile(
            UpsertRoommateProfileRequest request,
            AuthenticatedUser actor,
            String acceptLanguage) {
        RoommateProfile profile = roommateProfileRepository.findByTenantId(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Roommate profile not found"));

        ValidatedInput validated = validateRequest(request, acceptLanguage);
        profile.update(
                validated.city().cityId(),
                request.budgetMin(),
                request.budgetMax(),
                request.budgetCurrency(),
                request.moveInDate(),
                validated.tags(),
                request.bio(),
                profile.isActive(),
                Instant.now(clock));

        RoommateProfile saved = roommateProfileRepository.save(profile);
        return toResponse(saved, validated.city());
    }

    @Override
    @Transactional(readOnly = true)
    public boolean hasProfile(Long tenantId) {
        return roommateProfileRepository.existsByTenantId(tenantId);
    }

    private ValidatedInput validateRequest(UpsertRoommateProfileRequest request, String acceptLanguage) {
        if (request.budgetMax().compareTo(request.budgetMin()) < 0) {
            throw new IllegalArgumentException("budgetMax must be greater than or equal to budgetMin");
        }
        if (request.moveInDate().isBefore(LocalDate.now(clock))) {
            throw new IllegalArgumentException("moveInDate must be today or in the future");
        }

        Set<LifestyleTag> tags = request.lifestyleTags() == null ? Set.of() : request.lifestyleTags();
        for (LifestyleTag tag : tags) {
            if (tag == null) {
                throw new IllegalArgumentException("lifestyleTags must not contain null");
            }
        }
        LifestyleTag.validateNoContradictions(tags);

        CitySummary city = roommateLocationLookup.findCity(request.cityId(), acceptLanguage)
                .orElseThrow(() -> new IllegalArgumentException("cityId must reference a valid city location"));

        return new ValidatedInput(tags, city);
    }

    private RoommateProfileResponse toResponse(RoommateProfile profile, CitySummary city) {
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
                profile.isActive(),
                profile.getCreatedAt(),
                profile.getUpdatedAt());
    }

    private record ValidatedInput(Set<LifestyleTag> tags, CitySummary city) {
    }
}
