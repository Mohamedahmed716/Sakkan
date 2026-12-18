package com.sakan.location.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

import com.sakan.common.i18n.AcceptLanguageResolver;
import com.sakan.location.domain.LocationType;
import com.sakan.location.dto.LocationResponse;
import com.sakan.location.repository.LocationRepository;
import com.sakan.location.repository.LocationRepository.LocationRecord;

@Service
public class LocationService {

    private final LocationRepository locations;

    public LocationService(LocationRepository locations) {
        this.locations = locations;
    }

    public List<LocationResponse> governorates(String acceptLanguage) {
        return localize(locations.findGovernorates(), acceptLanguage);
    }

    public List<LocationResponse> cities(long governorateId, String acceptLanguage) {
        return localize(locations.findChildren(governorateId, LocationType.GOVERNORATE, LocationType.CITY), acceptLanguage);
    }

    public List<LocationResponse> districts(long cityId, String acceptLanguage) {
        return localize(locations.findChildren(cityId, LocationType.CITY, LocationType.DISTRICT), acceptLanguage);
    }

    public List<LocationResponse> compounds(long districtId, String acceptLanguage) {
        return localize(locations.findChildren(districtId, LocationType.DISTRICT, LocationType.COMPOUND), acceptLanguage);
    }

    public Optional<LocationResponse> findCityById(long cityId, String acceptLanguage) {
        return locations.findById(cityId)
                .filter(location -> location.type() == LocationType.CITY)
                .map(location -> toResponse(location, AcceptLanguageResolver.prefersArabic(acceptLanguage)));
    }

    private static List<LocationResponse> localize(List<LocationRecord> rows, String acceptLanguage) {
        boolean arabic = AcceptLanguageResolver.prefersArabic(acceptLanguage);
        return rows.stream()
                .map(location -> toResponse(location, arabic))
                .toList();
    }

    private static LocationResponse toResponse(LocationRecord location, boolean arabic) {
        return new LocationResponse(
                location.id(),
                location.parentId(),
                location.type(),
                AcceptLanguageResolver.pick(location.nameEn(), location.nameAr(), arabic));
    }
}
