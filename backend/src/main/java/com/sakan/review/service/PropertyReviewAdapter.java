package com.sakan.review.service;

import java.util.Optional;

import org.springframework.stereotype.Component;

import com.sakan.property.service.PropertyReviewEligibility;

@Component
public class PropertyReviewAdapter implements PropertyReviewLookup {
    private final PropertyReviewEligibility propertyEligibility;

    public PropertyReviewAdapter(PropertyReviewEligibility propertyEligibility) {
        this.propertyEligibility = propertyEligibility;
    }

    @Override
    public Optional<PropertyReviewContext> findForReview(Long propertyId) {
        return propertyEligibility.findReviewDetails(propertyId)
                .map(details -> new PropertyReviewContext(details.id(), details.agentId()));
    }
}
