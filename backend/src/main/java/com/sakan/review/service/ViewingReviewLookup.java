package com.sakan.review.service;

import java.util.Optional;

public interface ViewingReviewLookup {
    Optional<ViewingReviewContext> findForReview(Long viewingId);
}

record ViewingReviewContext(Long id, Long tenantId, Long propertyId, String status) {
}
