package com.sakan.review.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.response.PageResponse;
import com.sakan.review.domain.Review;
import com.sakan.review.dto.AgentDirectoryItemResponse;
import com.sakan.review.dto.AgentDirectorySort;
import com.sakan.review.dto.AgentProfileResponse;
import com.sakan.review.repository.AgentDirectoryRepository;
import com.sakan.review.repository.ReviewRepository;
import com.sakan.support.tags.RegressionTest;
import com.sakan.support.tags.UnitTest;
import com.sakan.user.service.UserService;

@RegressionTest
@UnitTest
@ExtendWith(MockitoExtension.class)
class AgentDirectoryServiceTest {

    @Mock
    private AgentDirectoryRepository agentDirectoryRepository;

    @Mock
    private ReviewRepository reviewRepository;

    @Mock
    private UserService userService;

    private AgentDirectoryService service;

    @BeforeEach
    void setUp() {
        service = new AgentDirectoryService(agentDirectoryRepository, reviewRepository, userService);
    }

    @Test
    void getAgentProfile_withNoReviews_returnsZeroRatingAndSkipsUserLookup() {
        AgentDirectoryItemResponse agent = new AgentDirectoryItemResponse(
                10L, "agent_zero", "+201000000001", new BigDecimal("0.00"), 0L);
        when(agentDirectoryRepository.findAgentById(10L)).thenReturn(Optional.of(agent));
        when(reviewRepository.findByAgentIdOrderByCreatedAtDescIdDesc(10L, PageRequest.of(0, 10)))
                .thenReturn(Page.empty(PageRequest.of(0, 10)));

        AgentProfileResponse response = service.getAgentProfile(10L, 0, 10);

        assertThat(response.id()).isEqualTo(10L);
        assertThat(response.averageRating()).isEqualByComparingTo("0.00");
        assertThat(response.reviewCount()).isZero();
        assertThat(response.reviews().content()).isEmpty();
        verify(userService, never()).findEnabledUsernamesByIds(any());
    }

    @Test
    void getAgentProfile_sanitizesReviewerDisplayNames() {
        AgentDirectoryItemResponse agent = new AgentDirectoryItemResponse(
                10L, "agent_one", "+201000000002", new BigDecimal("4.50"), 3L);
        Review r1 = review(1L, 100L, 10L, 5, "Great service", Instant.parse("2026-12-03T10:00:00Z"));
        Review r2 = review(2L, 101L, 10L, 4, "Good", Instant.parse("2026-12-02T10:00:00Z"));
        Review r3 = review(3L, 102L, 10L, 5, null, Instant.parse("2026-12-01T10:00:00Z"));

        when(agentDirectoryRepository.findAgentById(10L)).thenReturn(Optional.of(agent));
        when(reviewRepository.findByAgentIdOrderByCreatedAtDescIdDesc(10L, PageRequest.of(0, 10)))
                .thenReturn(new PageImpl<>(List.of(r1, r2, r3), PageRequest.of(0, 10), 3));
        when(userService.findEnabledUsernamesByIds(List.of(100L, 101L, 102L)))
                .thenReturn(Map.of(100L, "nadia", 101L, "omar@sakan.test"));

        AgentProfileResponse response = service.getAgentProfile(10L, 0, 10);

        assertThat(response.reviews().content()).hasSize(3);
        assertThat(response.reviews().content().get(0).reviewerName()).isEqualTo("nadia");
        assertThat(response.reviews().content().get(1).reviewerName()).isEqualTo("Tenant #101");
        assertThat(response.reviews().content().get(2).reviewerName()).isEqualTo("Tenant #102");
    }

    @Test
    void getAgentProfile_throwsNotFoundForNonAgent() {
        when(agentDirectoryRepository.findAgentById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getAgentProfile(99L, 0, 10))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void listAgents_defaultsToRatingDescAndForwardsParameters() {
        AgentDirectoryItemResponse item = new AgentDirectoryItemResponse(
                10L, "top_agent", null, new BigDecimal("4.80"), 5L);
        when(agentDirectoryRepository.findAgents(
                eq(new BigDecimal("4.0")), eq(AgentDirectorySort.RATING_DESC), eq(PageRequest.of(0, 12))))
                .thenReturn(new PageImpl<>(List.of(item), PageRequest.of(0, 12), 1));

        PageResponse<AgentDirectoryItemResponse> result = service.listAgents(
                new BigDecimal("4.0"), null, 0, 12);

        assertThat(result.content()).containsExactly(item);
        assertThat(result.totalElements()).isEqualTo(1);
    }

    @Test
    void listAgents_supportsRatingAscAndReviewsDesc() {
        when(agentDirectoryRepository.findAgents(null, AgentDirectorySort.RATING_ASC, PageRequest.of(1, 5)))
                .thenReturn(Page.empty(PageRequest.of(1, 5)));
        when(agentDirectoryRepository.findAgents(null, AgentDirectorySort.REVIEWS_DESC, PageRequest.of(0, 5)))
                .thenReturn(Page.empty(PageRequest.of(0, 5)));

        service.listAgents(null, "rating,asc", 1, 5);
        service.listAgents(null, "reviews,desc", 0, 5);

        verify(agentDirectoryRepository).findAgents(null, AgentDirectorySort.RATING_ASC, PageRequest.of(1, 5));
        verify(agentDirectoryRepository).findAgents(null, AgentDirectorySort.REVIEWS_DESC, PageRequest.of(0, 5));
    }

    @Test
    void rejectsInvalidPaginationFilterAndSort() {
        assertThatThrownBy(() -> service.getAgentProfile(1L, -1, 10))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getAgentProfile(1L, 0, 0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getAgentProfile(1L, 0, 51))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.listAgents(new BigDecimal("-0.1"), "rating,desc", 0, 10))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.listAgents(new BigDecimal("5.1"), "rating,desc", 0, 10))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.listAgents(null, "name,asc", 0, 10))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private Review review(Long id, Long reviewerId, Long agentId, int rating, String comment, Instant createdAt) {
        Review r = new Review();
        r.setId(id);
        r.setReviewerId(reviewerId);
        r.setAgentId(agentId);
        r.setRating(rating);
        r.setComment(comment);
        r.setCreatedAt(createdAt);
        return r;
    }
}
