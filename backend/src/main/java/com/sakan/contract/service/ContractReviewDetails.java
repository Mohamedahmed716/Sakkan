package com.sakan.contract.service;

import com.sakan.contract.domain.ContractStatus;

public record ContractReviewDetails(Long id, Long tenantId, Long propertyId, ContractStatus status) {
}
