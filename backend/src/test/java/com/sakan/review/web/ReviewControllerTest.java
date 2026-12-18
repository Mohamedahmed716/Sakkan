package com.sakan.review.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.Set;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;

import com.sakan.common.exception.ForbiddenOperationException;
import com.sakan.common.exception.GlobalExceptionHandler;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.common.security.CurrentUserProvider;
import com.sakan.review.dto.CreateReviewRequest;
import com.sakan.review.dto.ReviewResponse;
import com.sakan.review.service.ReviewService;
import com.sakan.review.service.ReviewConflictException;
import com.sakan.review.service.ReviewNotEligibleException;
import com.sakan.support.tags.RegressionTest;
import com.sakan.support.tags.UnitTest;

@ExtendWith(MockitoExtension.class)
@RegressionTest
@UnitTest
class ReviewControllerTest {

    @Mock private ReviewService reviewService;
    @Mock private CurrentUserProvider currentUserProvider;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        LocalValidatorFactoryBean validator = new LocalValidatorFactoryBean();
        validator.afterPropertiesSet();
        mvc = MockMvcBuilders.standaloneSetup(new ReviewController(reviewService, currentUserProvider))
                .setValidator(validator)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void createsReviewAndReturnsLocation() throws Exception {
        when(currentUserProvider.require())
                .thenReturn(new AuthenticatedUser(11L, Set.of(AuthenticatedUser.BUYER_TENANT)));
        when(reviewService.submit(any(CreateReviewRequest.class), any(AuthenticatedUser.class)))
                .thenReturn(new ReviewResponse(17L, 11L, 20L, 90L, null, 5, "Excellent", Instant.parse("2026-12-01T00:00:00Z")));

        mvc.perform(post("/api/reviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"viewingId\":90,\"rating\":5,\"comment\":\"Excellent\"}"))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/reviews/17"))
                .andExpect(jsonPath("$.agentId").value(20))
                .andExpect(jsonPath("$.rating").value(5));
    }

    @Test
    void listsTheCallersAlreadyReviewedViewingIds() throws Exception {
        when(currentUserProvider.require())
                .thenReturn(new AuthenticatedUser(11L, Set.of(AuthenticatedUser.BUYER_TENANT)));
        when(reviewService.getMyReviewedViewingIds(any(AuthenticatedUser.class))).thenReturn(List.of(90L, 91L));

        mvc.perform(get("/api/reviews/my/viewings"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0]").value(90))
                .andExpect(jsonPath("$[1]").value(91));
    }

    @Test
    void rejectsMissingRatingAndInvalidSourceBeforeCallingService() throws Exception {
        mvc.perform(post("/api/reviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"viewingId\":90,\"rating\":6}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mvc.perform(post("/api/reviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":4}"))
                .andExpect(status().isBadRequest());

        verify(reviewService, never()).submit(any(CreateReviewRequest.class), any(AuthenticatedUser.class));
    }

    @Test
    void mapsWrongRoleToProblemDetailForbidden() throws Exception {
        when(currentUserProvider.require()).thenReturn(new AuthenticatedUser(12L, Set.of(AuthenticatedUser.OWNER)));
        when(reviewService.submit(any(CreateReviewRequest.class), any(AuthenticatedUser.class)))
                .thenThrow(new ForbiddenOperationException("Only a buyer or tenant can submit a review"));

        mvc.perform(post("/api/reviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"viewingId\":90,\"rating\":4}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.title").value("Forbidden"));
    }

    @Test
    void mapsDuplicateAndIncompleteSourcesToConflictProblemDetails() throws Exception {
        when(currentUserProvider.require())
                .thenReturn(new AuthenticatedUser(11L, Set.of(AuthenticatedUser.BUYER_TENANT)));
        java.util.concurrent.atomic.AtomicInteger calls = new java.util.concurrent.atomic.AtomicInteger();
        when(reviewService.submit(any(CreateReviewRequest.class), any(AuthenticatedUser.class)))
                .thenAnswer(invocation -> calls.getAndIncrement() == 0
                        ? throwConflict() : throwNotEligible());

        mvc.perform(post("/api/reviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"viewingId\":90,\"rating\":4}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.type").value("https://api.sakan.com/errors/review-conflict"));

        mvc.perform(post("/api/reviews")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"viewingId\":90,\"rating\":4}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.type").value("https://api.sakan.com/errors/review-not-eligible"));
    }

    private ReviewResponse throwConflict() {
        throw new ReviewConflictException("A review already exists for this source");
    }

    private ReviewResponse throwNotEligible() {
        throw new ReviewNotEligibleException("Viewing is incomplete");
    }
}
