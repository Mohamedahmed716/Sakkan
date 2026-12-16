package com.sakan.review.service;

import java.util.Optional;

public interface PropertyReviewLookup {
    Optional<PropertyReviewContext> findForReview(Long propertyId);
}

record PropertyReviewContext(Long id, Long agentId) {
}
