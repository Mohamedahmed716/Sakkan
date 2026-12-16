package com.sakan.review.service;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.sakan.common.exception.ForbiddenOperationException;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.review.dto.CreateReviewRequest;
import com.sakan.review.repository.ReviewRepository;

@ExtendWith(MockitoExtension.class)
class ReviewServiceTest {

    private static final Long TENANT_ID = 10L;
    private static final Long AGENT_ID = 20L;
    private static final Long PROPERTY_ID = 30L;

    @Mock private ReviewRepository reviewRepository;
    @Mock private ViewingReviewLookup viewingLookup;
    @Mock private ContractReviewLookup contractLookup;
    @Mock private PropertyReviewLookup propertyLookup;
    @Mock private AgentRatingStore agentRatingStore;

    private ReviewService service;

    @BeforeEach
    void setUp() {
        service = new ReviewService(reviewRepository, viewingLookup, contractLookup, propertyLookup, agentRatingStore);
    }

    @Test
    void rejectsNonTenantBeforeReadingReviewSource() {
        AuthenticatedUser owner = new AuthenticatedUser(TENANT_ID, java.util.Set.of(AuthenticatedUser.OWNER));

        assertThrows(ForbiddenOperationException.class,
                () -> service.submit(new CreateReviewRequest(100L, null, 5, null), owner));

        verify(viewingLookup, never()).findForReview(anyLong());
        verify(reviewRepository, never()).save(any());
    }

    @Test
    void rejectsViewingOwnedByAnotherTenant() {
        AuthenticatedUser tenant = new AuthenticatedUser(TENANT_ID, java.util.Set.of(AuthenticatedUser.BUYER_TENANT));
        when(viewingLookup.findForReview(100L))
                .thenReturn(Optional.of(new ViewingReviewContext(100L, 99L, PROPERTY_ID, "COMPLETED")));

        assertThrows(ForbiddenOperationException.class,
                () -> service.submit(new CreateReviewRequest(100L, null, 5, null), tenant));

        verify(reviewRepository, never()).save(any());
    }

    @Test
    void rejectsViewingThatIsNotCompleted() {
        AuthenticatedUser tenant = new AuthenticatedUser(TENANT_ID, java.util.Set.of(AuthenticatedUser.BUYER_TENANT));
        when(viewingLookup.findForReview(100L))
                .thenReturn(Optional.of(new ViewingReviewContext(100L, TENANT_ID, PROPERTY_ID, "CONFIRMED")));

        assertThrows(ReviewNotEligibleException.class,
                () -> service.submit(new CreateReviewRequest(100L, null, 5, null), tenant));

        verify(reviewRepository, never()).save(any());
    }

    @Test
    void rejectsDuplicateReviewForTheSameViewing() {
        AuthenticatedUser tenant = new AuthenticatedUser(TENANT_ID, java.util.Set.of(AuthenticatedUser.BUYER_TENANT));
        when(viewingLookup.findForReview(100L))
                .thenReturn(Optional.of(new ViewingReviewContext(100L, TENANT_ID, PROPERTY_ID, "COMPLETED")));
        when(propertyLookup.findForReview(PROPERTY_ID))
                .thenReturn(Optional.of(new PropertyReviewContext(PROPERTY_ID, AGENT_ID)));
        when(agentRatingStore.hasProfile(AGENT_ID)).thenReturn(true);
        when(reviewRepository.existsByViewingId(100L)).thenReturn(true);

        assertThrows(ReviewConflictException.class,
                () -> service.submit(new CreateReviewRequest(100L, null, 5, null), tenant));

        verify(reviewRepository, never()).save(any());
    }

    @Test
    void rejectsReviewForAgentWithoutProfile() {
        AuthenticatedUser tenant = new AuthenticatedUser(TENANT_ID, java.util.Set.of(AuthenticatedUser.BUYER_TENANT));
        when(viewingLookup.findForReview(100L))
                .thenReturn(Optional.of(new ViewingReviewContext(100L, TENANT_ID, PROPERTY_ID, "COMPLETED")));
        when(propertyLookup.findForReview(PROPERTY_ID))
                .thenReturn(Optional.of(new PropertyReviewContext(PROPERTY_ID, AGENT_ID)));
        when(agentRatingStore.hasProfile(AGENT_ID)).thenReturn(false);

        assertThrows(com.sakan.common.exception.ResourceNotFoundException.class,
                () -> service.submit(new CreateReviewRequest(100L, null, 5, null), tenant));

        verify(reviewRepository, never()).save(any());
    }
}
