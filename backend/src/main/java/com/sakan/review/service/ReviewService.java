package com.sakan.review.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.ForbiddenOperationException;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.review.domain.Review;
import com.sakan.review.dto.CreateReviewRequest;
import com.sakan.review.dto.ReviewResponse;
import com.sakan.review.repository.ReviewRepository;

@Service
@Transactional
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final ViewingReviewLookup viewingLookup;
    private final ContractReviewLookup contractLookup;
    private final PropertyReviewLookup propertyLookup;
    private final AgentRatingStore agentRatingStore;

    public ReviewService(
            ReviewRepository reviewRepository,
            ViewingReviewLookup viewingLookup,
            ContractReviewLookup contractLookup,
            PropertyReviewLookup propertyLookup,
            AgentRatingStore agentRatingStore) {
        this.reviewRepository = reviewRepository;
        this.viewingLookup = viewingLookup;
        this.contractLookup = contractLookup;
        this.propertyLookup = propertyLookup;
        this.agentRatingStore = agentRatingStore;
    }

    public ReviewResponse submit(CreateReviewRequest request, AuthenticatedUser actor) {
        if (actor == null || !actor.hasRole(AuthenticatedUser.BUYER_TENANT)) {
            throw new ForbiddenOperationException("Only a buyer or tenant can submit a review");
        }
        if (request == null || ((request.viewingId() == null) == (request.contractId() == null))) {
            throw new IllegalArgumentException("Exactly one viewingId or contractId is required");
        }
        if (request.rating() == null || request.rating() < 1 || request.rating() > 5) {
            throw new IllegalArgumentException("Rating must be between 1 and 5");
        }
        if (request.comment() != null && request.comment().length() > 1000) {
            throw new IllegalArgumentException("Comment must not exceed 1000 characters");
        }

        Long propertyId;
        if (request.viewingId() != null) {
            ViewingReviewContext viewing = viewingLookup.findForReview(request.viewingId())
                    .orElseThrow(() -> new ResourceNotFoundException("Viewing " + request.viewingId() + " not found"));
            if (!actor.id().equals(viewing.tenantId())) {
                throw new ForbiddenOperationException("You can only review an agent from your own viewing");
            }
            if (!"COMPLETED".equals(viewing.status())) {
                throw new ReviewNotEligibleException("A viewing must be completed before it can be reviewed");
            }
            propertyId = viewing.propertyId();
        } else {
            ContractReviewContext contract = contractLookup.findForReview(request.contractId())
                    .orElseThrow(() -> new ResourceNotFoundException("Contract " + request.contractId() + " not found"));
            if (!actor.id().equals(contract.tenantId())) {
                throw new ForbiddenOperationException("You can only review an agent from your own contract");
            }
            if (!"COMPLETED".equals(contract.status())) {
                throw new ReviewNotEligibleException("A contract must be completed before it can be reviewed");
            }
            propertyId = contract.propertyId();
        }

        PropertyReviewContext property = propertyLookup.findForReview(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Property " + propertyId + " not found"));
        if (property.agentId() == null || !agentRatingStore.hasProfile(property.agentId())) {
            throw new ResourceNotFoundException("Agent profile not found for this property");
        }

        Long agentId = property.agentId();
        agentRatingStore.lockProfile(agentId);
        boolean duplicate = request.viewingId() != null
                ? reviewRepository.existsByViewingId(request.viewingId())
                : reviewRepository.existsByContractId(request.contractId());
        if (duplicate) {
            throw new ReviewConflictException("A review already exists for this source");
        }

        Review review = new Review();
        review.setReviewerId(actor.id());
        review.setAgentId(agentId);
        review.setViewingId(request.viewingId());
        review.setContractId(request.contractId());
        review.setRating(request.rating());
        review.setComment(request.comment());

        Review saved;
        try {
            saved = reviewRepository.saveAndFlush(review);
        } catch (DataIntegrityViolationException ex) {
            throw new ReviewConflictException("A review already exists for this source");
        }

        long count = reviewRepository.countByAgentId(agentId);
        Double average = reviewRepository.averageRatingByAgentId(agentId);
        BigDecimal roundedAverage = BigDecimal.valueOf(average == null ? 0.0 : average)
                .setScale(2, RoundingMode.HALF_UP);
        agentRatingStore.updateRating(agentId, roundedAverage, count);
        return new ReviewResponse(saved.getId(), saved.getReviewerId(), saved.getAgentId(),
                saved.getViewingId(), saved.getContractId(), saved.getRating(), saved.getComment(), saved.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public List<Long> getMyReviewedViewingIds(AuthenticatedUser actor) {
        if (actor == null || !actor.hasRole(AuthenticatedUser.BUYER_TENANT)) {
            throw new ForbiddenOperationException("Only a buyer or tenant can view their review status");
        }
        return reviewRepository.findReviewedViewingIdsByReviewerId(actor.id());
    }
}
