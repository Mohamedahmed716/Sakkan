package com.sakan.property.service;

import java.util.Optional;

public interface PropertyReviewEligibility {
    Optional<PropertyReviewDetails> findReviewDetails(Long propertyId);
}
