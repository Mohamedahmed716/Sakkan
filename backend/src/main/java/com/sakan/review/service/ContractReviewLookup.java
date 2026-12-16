package com.sakan.review.service;

import java.util.Optional;

public interface ContractReviewLookup {
    Optional<ContractReviewContext> findForReview(Long contractId);
}

record ContractReviewContext(Long id, Long tenantId, Long propertyId, String status) {
}
