package com.sakan.review.service;

import java.util.Optional;

import org.springframework.stereotype.Component;

import com.sakan.viewing.service.ViewingService;

@Component
public class ViewingReviewAdapter implements ViewingReviewLookup {
    private final ViewingService viewingService;

    public ViewingReviewAdapter(ViewingService viewingService) {
        this.viewingService = viewingService;
    }

    @Override
    public Optional<ViewingReviewContext> findForReview(Long viewingId) {
        return viewingService.findReviewDetails(viewingId).map(details -> new ViewingReviewContext(
                details.id(), details.buyerId(), details.propertyId(), details.status().name()));
    }
}
