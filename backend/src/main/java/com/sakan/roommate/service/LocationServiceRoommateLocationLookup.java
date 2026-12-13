package com.sakan.roommate.service;

import java.util.Optional;

import org.springframework.stereotype.Component;

import com.sakan.location.service.LocationService;

@Component
public class LocationServiceRoommateLocationLookup implements RoommateLocationLookup {

    private final LocationService locationService;

    public LocationServiceRoommateLocationLookup(LocationService locationService) {
        this.locationService = locationService;
    }

    @Override
    public Optional<CitySummary> findCity(Long cityId, String acceptLanguage) {
        if (cityId == null) {
            return Optional.empty();
        }
        return locationService.findCityById(cityId, acceptLanguage)
                .map(city -> new CitySummary(city.id(), city.parentId(), city.name()));
    }
}
