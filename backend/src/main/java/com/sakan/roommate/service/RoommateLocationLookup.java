package com.sakan.roommate.service;

import java.util.Optional;

public interface RoommateLocationLookup {

    Optional<CitySummary> findCity(Long cityId, String acceptLanguage);

    record CitySummary(Long cityId, Long governorateId, String cityName) {
    }
}
