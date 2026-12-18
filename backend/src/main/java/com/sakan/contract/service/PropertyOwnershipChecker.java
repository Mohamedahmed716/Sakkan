package com.sakan.contract.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Component;

import com.sakan.common.domain.Currency;
import com.sakan.property.domain.PropertyPurpose;
import com.sakan.property.domain.PropertyStatus;
import com.sakan.property.service.PropertyService;

/**
 * Checks whether a user is the owner or assigned agent of a given property and resolves the
 * property's actual owner ID, purpose, status, and currency.
 *
 * <p>Talks to the {@code property} module strictly through {@link PropertyService} (never
 * {@code PropertyRepository}) to respect modular monolith boundaries.
 */
public interface PropertyOwnershipChecker {

    record PropertyParties(
            Long ownerId,
            Long agentId,
            PropertyPurpose purpose,
            PropertyStatus status,
            Currency currency) {

        public PropertyParties(Long ownerId, Long agentId) {
            this(ownerId, agentId, PropertyPurpose.RENT, PropertyStatus.PUBLISHED, null);
        }

        public boolean isOwnerOrAgent(Long userId) {
            return userId != null && (userId.equals(ownerId) || userId.equals(agentId));
        }
    }

    Optional<PropertyParties> findParties(Long propertyId, Long userId);

    default List<Long> findManagedPropertyIds(Long userId) {
        return List.of();
    }

    default java.util.Map<Long, String> findPropertyTitlesByIds(java.util.Collection<Long> propertyIds) {
        return java.util.Map.of();
    }

    @Component
    class PropertyServiceOwnershipChecker implements PropertyOwnershipChecker {

        private final PropertyService propertyService;

        public PropertyServiceOwnershipChecker(PropertyService propertyService) {
            this.propertyService = propertyService;
        }

        @Override
        public Optional<PropertyParties> findParties(Long propertyId, Long userId) {
            if (propertyId == null || userId == null) {
                return Optional.empty();
            }
            return propertyService.findOwnership(propertyId)
                    .map(o -> new PropertyParties(o.ownerId(), o.agentId(), o.purpose(), o.status(), o.currency()));
        }

        @Override
        public List<Long> findManagedPropertyIds(Long userId) {
            if (userId == null) {
                return List.of();
            }
            List<Long> ids = propertyService.findManagedPropertyIds(userId);
            return ids == null ? List.of() : ids;
        }

        @Override
        public java.util.Map<Long, String> findPropertyTitlesByIds(java.util.Collection<Long> propertyIds) {
            if (propertyIds == null || propertyIds.isEmpty()) {
                return java.util.Map.of();
            }
            java.util.Map<Long, String> titles = propertyService.findTitlesByIds(propertyIds);
            return titles == null ? java.util.Map.of() : titles;
        }
    }
}
