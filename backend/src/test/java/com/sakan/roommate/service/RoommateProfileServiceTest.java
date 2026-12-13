package com.sakan.roommate.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.LinkedHashSet;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import com.sakan.common.domain.Currency;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.exception.RoommateProfileConflictException;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.domain.LifestyleTag;
import com.sakan.roommate.domain.RoommateProfile;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.UpsertRoommateProfileRequest;
import com.sakan.roommate.repository.RoommateProfileRepository;
import com.sakan.roommate.service.RoommateLocationLookup.CitySummary;
import com.sakan.support.tags.UnitTest;

@UnitTest
class RoommateProfileServiceTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-13T12:00:00Z");
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 13);
    private static final Long TENANT_ID = 42L;
    private static final Long CITY_ID = 4L;
    private static final Long GOVERNORATE_ID = 1L;
    private static final AuthenticatedUser TENANT = new AuthenticatedUser(TENANT_ID, Set.of(AuthenticatedUser.BUYER_TENANT));
    private static final CitySummary NEW_CAIRO_EN = new CitySummary(CITY_ID, GOVERNORATE_ID, "New Cairo");
    private static final CitySummary NEW_CAIRO_AR = new CitySummary(CITY_ID, GOVERNORATE_ID, "القاهرة الجديدة");

    private RoommateProfileRepository repository;
    private RoommateLocationLookup locationLookup;
    private Clock clock;
    private RoommateProfileServiceImpl service;

    @BeforeEach
    void setUp() {
        repository = mock(RoommateProfileRepository.class);
        locationLookup = mock(RoommateLocationLookup.class);
        clock = Clock.fixed(FIXED_NOW, ZoneOffset.UTC);
        service = new RoommateProfileServiceImpl(repository, locationLookup, clock);
    }

    @Test
    @DisplayName("createProfile persists normalized profile with Clock timestamps and localized city info")
    void createProfile_happyPath() {
        UpsertRoommateProfileRequest request = new UpsertRoommateProfileRequest(
                CITY_ID,
                new BigDecimal("5000.00"),
                new BigDecimal("8000.00"),
                Currency.EGP,
                TODAY,
                Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.QUIET),
                "  Looking for a clean flatshare  ");

        when(repository.existsByTenantId(TENANT_ID)).thenReturn(false);
        when(locationLookup.findCity(CITY_ID, "en")).thenReturn(Optional.of(NEW_CAIRO_EN));
        when(repository.saveAndFlush(any(RoommateProfile.class))).thenAnswer(inv -> inv.getArgument(0));

        RoommateProfileResponse response = service.createProfile(request, TENANT, "en");

        assertThat(response.tenantId()).isEqualTo(TENANT_ID);
        assertThat(response.cityId()).isEqualTo(CITY_ID);
        assertThat(response.governorateId()).isEqualTo(GOVERNORATE_ID);
        assertThat(response.cityName()).isEqualTo("New Cairo");
        assertThat(response.budgetMin()).isEqualByComparingTo("5000.00");
        assertThat(response.budgetMax()).isEqualByComparingTo("8000.00");
        assertThat(response.budgetCurrency()).isEqualTo(Currency.EGP);
        assertThat(response.moveInDate()).isEqualTo(TODAY);
        assertThat(response.lifestyleTags()).containsExactlyInAnyOrder(LifestyleTag.NON_SMOKER, LifestyleTag.QUIET);
        assertThat(response.bio()).isEqualTo("Looking for a clean flatshare");
        assertThat(response.active()).isTrue();
        assertThat(response.createdAt()).isEqualTo(FIXED_NOW);
        assertThat(response.updatedAt()).isEqualTo(FIXED_NOW);
    }

    @Test
    @DisplayName("createProfile normalizes blank bio to null and null tags to empty set")
    void createProfile_blankBioAndNullTags() {
        UpsertRoommateProfileRequest request = new UpsertRoommateProfileRequest(
                CITY_ID,
                new BigDecimal("6000.00"),
                new BigDecimal("6000.00"),
                Currency.EGP,
                TODAY.plusDays(10),
                null,
                "   ");

        when(repository.existsByTenantId(TENANT_ID)).thenReturn(false);
        when(locationLookup.findCity(CITY_ID, null)).thenReturn(Optional.of(NEW_CAIRO_EN));
        when(repository.saveAndFlush(any(RoommateProfile.class))).thenAnswer(inv -> inv.getArgument(0));

        RoommateProfileResponse response = service.createProfile(request, TENANT, null);

        assertThat(response.bio()).isNull();
        assertThat(response.lifestyleTags()).isEmpty();
    }

    @Test
    @DisplayName("createProfile throws 409 RoommateProfileConflictException when tenant already has a profile")
    void createProfile_duplicateTenant_throwsConflict() {
        UpsertRoommateProfileRequest request = validRequest();
        when(repository.existsByTenantId(TENANT_ID)).thenReturn(true);

        assertThatThrownBy(() -> service.createProfile(request, TENANT, "en"))
                .isInstanceOf(RoommateProfileConflictException.class);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("createProfile translates concurrent DataIntegrityViolationException to RoommateProfileConflictException")
    void createProfile_concurrentDuplicateInsert_throwsConflict() {
        UpsertRoommateProfileRequest request = validRequest();
        when(repository.existsByTenantId(TENANT_ID)).thenReturn(false);
        when(locationLookup.findCity(CITY_ID, "en")).thenReturn(Optional.of(NEW_CAIRO_EN));
        when(repository.saveAndFlush(any(RoommateProfile.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate key value violates unique constraint"));

        assertThatThrownBy(() -> service.createProfile(request, TENANT, "en"))
                .isInstanceOf(RoommateProfileConflictException.class);
    }

    @Test
    @DisplayName("createProfile rejects inverted budget, past move-in date, non-city ID, contradictory tags, and null tag element")
    void createProfile_validationFailures() {
        when(repository.existsByTenantId(TENANT_ID)).thenReturn(false);
        when(locationLookup.findCity(CITY_ID, "en")).thenReturn(Optional.of(NEW_CAIRO_EN));

        UpsertRoommateProfileRequest invertedBudget = new UpsertRoommateProfileRequest(
                CITY_ID, new BigDecimal("9000"), new BigDecimal("5000"), Currency.EGP, TODAY, Set.of(), null);
        assertThatThrownBy(() -> service.createProfile(invertedBudget, TENANT, "en"))
                .isInstanceOf(IllegalArgumentException.class);

        UpsertRoommateProfileRequest pastDate = new UpsertRoommateProfileRequest(
                CITY_ID, new BigDecimal("5000"), new BigDecimal("8000"), Currency.EGP, TODAY.minusDays(1), Set.of(), null);
        assertThatThrownBy(() -> service.createProfile(pastDate, TENANT, "en"))
                .isInstanceOf(IllegalArgumentException.class);

        when(locationLookup.findCity(99L, "en")).thenReturn(Optional.empty());
        UpsertRoommateProfileRequest invalidCity = new UpsertRoommateProfileRequest(
                99L, new BigDecimal("5000"), new BigDecimal("8000"), Currency.EGP, TODAY, Set.of(), null);
        assertThatThrownBy(() -> service.createProfile(invalidCity, TENANT, "en"))
                .isInstanceOf(IllegalArgumentException.class);

        UpsertRoommateProfileRequest contradictory = new UpsertRoommateProfileRequest(
                CITY_ID, new BigDecimal("5000"), new BigDecimal("8000"), Currency.EGP, TODAY,
                Set.of(LifestyleTag.SMOKER, LifestyleTag.NON_SMOKER), null);
        assertThatThrownBy(() -> service.createProfile(contradictory, TENANT, "en"))
                .isInstanceOf(IllegalArgumentException.class);

        Set<LifestyleTag> withNull = new LinkedHashSet<>();
        withNull.add(LifestyleTag.TIDY);
        withNull.add(null);
        UpsertRoommateProfileRequest nullTag = new UpsertRoommateProfileRequest(
                CITY_ID, new BigDecimal("5000"), new BigDecimal("8000"), Currency.EGP, TODAY, withNull, null);
        assertThatThrownBy(() -> service.createProfile(nullTag, TENANT, "en"))
                .isInstanceOf(IllegalArgumentException.class);

        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    @DisplayName("getMyProfile returns localized response when found and throws 404 when absent")
    void getMyProfile_foundAndNotFound() {
        RoommateProfile existing = RoommateProfile.create(
                TENANT_ID, CITY_ID, new BigDecimal("5000"), new BigDecimal("8000"),
                Currency.EGP, TODAY.plusDays(5), Set.of(LifestyleTag.TIDY), "Bio", FIXED_NOW);
        when(repository.findByTenantId(TENANT_ID)).thenReturn(Optional.of(existing));
        when(locationLookup.findCity(CITY_ID, "ar")).thenReturn(Optional.of(NEW_CAIRO_AR));

        RoommateProfileResponse response = service.getMyProfile(TENANT, "ar");
        assertThat(response.tenantId()).isEqualTo(TENANT_ID);
        assertThat(response.cityName()).isEqualTo("القاهرة الجديدة");
        assertThat(response.governorateId()).isEqualTo(GOVERNORATE_ID);

        when(repository.findByTenantId(TENANT_ID)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.getMyProfile(TENANT, "en"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("updateMyProfile updates fields while preserving active flag and createdAt, rejects 404 and invalid input")
    void updateMyProfile_happyPathNotFoundAndValidation() {
        Instant createdAt = Instant.parse("2026-12-01T08:00:00Z");
        RoommateProfile existing = RoommateProfile.create(
                TENANT_ID, CITY_ID, new BigDecimal("5000"), new BigDecimal("8000"),
                Currency.EGP, TODAY.plusDays(5), Set.of(LifestyleTag.QUIET), "Old bio", createdAt);
        existing.update(
                CITY_ID, new BigDecimal("5000"), new BigDecimal("8000"),
                Currency.EGP, TODAY.plusDays(5), Set.of(LifestyleTag.QUIET), "Old bio", false, createdAt);

        Long newCityId = 9L;
        CitySummary zayed = new CitySummary(newCityId, 3L, "Sheikh Zayed City");
        UpsertRoommateProfileRequest updateReq = new UpsertRoommateProfileRequest(
                newCityId,
                new BigDecimal("150.00"),
                new BigDecimal("250.00"),
                Currency.USD,
                TODAY.plusDays(20),
                Set.of(LifestyleTag.EARLY_BIRD, LifestyleTag.WORK_FROM_HOME),
                "  Updated bio  ");

        when(repository.findByTenantId(TENANT_ID)).thenReturn(Optional.of(existing));
        when(locationLookup.findCity(newCityId, "en")).thenReturn(Optional.of(zayed));
        when(repository.save(existing)).thenReturn(existing);

        RoommateProfileResponse updated = service.updateMyProfile(updateReq, TENANT, "en");

        assertThat(updated.cityId()).isEqualTo(newCityId);
        assertThat(updated.governorateId()).isEqualTo(3L);
        assertThat(updated.cityName()).isEqualTo("Sheikh Zayed City");
        assertThat(updated.budgetMin()).isEqualByComparingTo("150.00");
        assertThat(updated.budgetMax()).isEqualByComparingTo("250.00");
        assertThat(updated.budgetCurrency()).isEqualTo(Currency.USD);
        assertThat(updated.moveInDate()).isEqualTo(TODAY.plusDays(20));
        assertThat(updated.lifestyleTags())
                .containsExactlyInAnyOrder(LifestyleTag.EARLY_BIRD, LifestyleTag.WORK_FROM_HOME);
        assertThat(updated.bio()).isEqualTo("Updated bio");
        assertThat(updated.active()).isFalse();
        assertThat(updated.createdAt()).isEqualTo(createdAt);
        assertThat(updated.updatedAt()).isEqualTo(FIXED_NOW);

        UpsertRoommateProfileRequest badUpdate = new UpsertRoommateProfileRequest(
                newCityId, new BigDecimal("300"), new BigDecimal("100"), Currency.USD, TODAY, Set.of(), null);
        assertThatThrownBy(() -> service.updateMyProfile(badUpdate, TENANT, "en"))
                .isInstanceOf(IllegalArgumentException.class);

        when(repository.findByTenantId(TENANT_ID)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.updateMyProfile(updateReq, TENANT, "en"))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("hasProfile delegates to repository existsByTenantId")
    void hasProfile_delegatesToRepository() {
        when(repository.existsByTenantId(TENANT_ID)).thenReturn(true);
        assertThat(service.hasProfile(TENANT_ID)).isTrue();

        when(repository.existsByTenantId(999L)).thenReturn(false);
        assertThat(service.hasProfile(999L)).isFalse();
    }

    private UpsertRoommateProfileRequest validRequest() {
        return new UpsertRoommateProfileRequest(
                CITY_ID,
                new BigDecimal("5000.00"),
                new BigDecimal("8000.00"),
                Currency.EGP,
                TODAY.plusDays(1),
                Set.of(LifestyleTag.NON_SMOKER),
                "Quiet roommate");
    }
}
