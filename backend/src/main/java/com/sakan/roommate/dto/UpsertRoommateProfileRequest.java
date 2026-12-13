package com.sakan.roommate.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;

import com.sakan.common.domain.Currency;
import com.sakan.roommate.domain.LifestyleTag;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record UpsertRoommateProfileRequest(
        @NotNull @Positive Long cityId,
        @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal budgetMin,
        @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal budgetMax,
        @NotNull Currency budgetCurrency,
        @NotNull LocalDate moveInDate,
        Set<LifestyleTag> lifestyleTags,
        @Size(max = 500) String bio) {

    public UpsertRoommateProfileRequest {
        // Use LinkedHashSet (not Set.copyOf) so a null element reaches service validation as 400 instead of NPE.
        lifestyleTags = lifestyleTags == null
                ? Set.of()
                : Collections.unmodifiableSet(new LinkedHashSet<>(lifestyleTags));
    }
}
