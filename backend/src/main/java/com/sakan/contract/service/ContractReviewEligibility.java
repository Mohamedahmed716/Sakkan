package com.sakan.contract.service;

import java.util.Optional;

import com.sakan.contract.domain.ContractStatus;

public interface ContractReviewEligibility {
    Optional<ContractReviewDetails> findReviewDetails(Long contractId);
}

