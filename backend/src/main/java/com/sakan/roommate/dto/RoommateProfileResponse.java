package com.sakan.roommate.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

import com.sakan.common.domain.Currency;
import com.sakan.roommate.domain.LifestyleTag;

public record RoommateProfileResponse(
        Long id,
        Long tenantId,
        Long cityId,
        Long governorateId,
        String cityName,
        BigDecimal budgetMin,
        BigDecimal budgetMax,
        Currency budgetCurrency,
        LocalDate moveInDate,
        Set<LifestyleTag> lifestyleTags,
        String bio,
        boolean active,
        Instant createdAt,
        Instant updatedAt) {

    public RoommateProfileResponse {
        lifestyleTags = lifestyleTags == null
                ? Set.of()
                : Collections.unmodifiableSet(new LinkedHashSet<>(lifestyleTags));
    }
}
