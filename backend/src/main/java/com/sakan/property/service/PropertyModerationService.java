package com.sakan.property.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.statemachine.StatusTransitionService;
import com.sakan.common.statemachine.StatusTransitions;
import com.sakan.property.domain.Property;
import com.sakan.property.domain.PropertyStatus;
import com.sakan.property.repository.PropertyRepository;

/** Service boundary for moderation workflows that need to verify or archive listings without cross-module repository access. */
@Service
@Transactional
public class PropertyModerationService {

    private static final StatusTransitions<PropertyStatus> PROPERTY_TRANSITIONS =
            StatusTransitions.from(PropertyStatus.class, PropertyStatus::allowedTargets);

    private final PropertyRepository propertyRepository;
    private final StatusTransitionService statusTransitionService;

    public PropertyModerationService(PropertyRepository propertyRepository,
                                     StatusTransitionService statusTransitionService) {
        this.propertyRepository = propertyRepository;
        this.statusTransitionService = statusTransitionService;
    }

    public Long lockPublishedListing(Long propertyId) {
        Property property = propertyRepository.findByIdForUpdate(propertyId)
                .filter(candidate -> candidate.getStatus() == PropertyStatus.PUBLISHED)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Published listing " + propertyId + " not found"));
        return property.getId();
    }

    public void archiveForModeration(Long propertyId, String actor) {
        Property property = propertyRepository.findByIdForUpdate(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Listing " + propertyId + " not found"));
        if (property.getStatus() != PropertyStatus.ARCHIVED) {
            PropertyStatus previous = property.getStatus();
            statusTransitionService.transition("Property", property.getId(), previous, PropertyStatus.ARCHIVED,
                    actor, PROPERTY_TRANSITIONS, property::setStatus);
            propertyRepository.save(property);
        }
    }
}
