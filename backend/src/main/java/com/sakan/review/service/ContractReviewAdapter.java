package com.sakan.review.service;

import java.util.Optional;

import org.springframework.stereotype.Component;

import com.sakan.contract.service.ContractReviewEligibility;

@Component
public class ContractReviewAdapter implements ContractReviewLookup {
    private final ContractReviewEligibility contractEligibility;

    public ContractReviewAdapter(ContractReviewEligibility contractEligibility) {
        this.contractEligibility = contractEligibility;
    }

    @Override
    public Optional<ContractReviewContext> findForReview(Long contractId) {
        return contractEligibility.findReviewDetails(contractId).map(details -> new ContractReviewContext(
                details.id(), details.tenantId(), details.propertyId(), details.status().name()));
    }
}
