package com.sakan.review.service;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.response.PageResponse;
import com.sakan.review.domain.Review;
import com.sakan.review.dto.AgentDirectoryItemResponse;
import com.sakan.review.dto.AgentDirectorySort;
import com.sakan.review.dto.AgentProfileResponse;
import com.sakan.review.dto.AgentReviewItemResponse;
import com.sakan.review.repository.AgentDirectoryRepository;
import com.sakan.review.repository.ReviewRepository;
import com.sakan.user.service.UserService;

@Service
@Transactional(readOnly = true)
public class AgentDirectoryService {

    private static final int MAX_PAGE_SIZE = 50;
    private static final BigDecimal MAX_RATING = BigDecimal.valueOf(5);

    private final AgentDirectoryRepository agentDirectoryRepository;
    private final ReviewRepository reviewRepository;
    private final UserService userService;

    public AgentDirectoryService(
            AgentDirectoryRepository agentDirectoryRepository,
            ReviewRepository reviewRepository,
            UserService userService) {
        this.agentDirectoryRepository = agentDirectoryRepository;
        this.reviewRepository = reviewRepository;
        this.userService = userService;
    }

    public PageResponse<AgentDirectoryItemResponse> listAgents(
            BigDecimal minRating,
            String sort,
            int page,
            int size) {
        validatePagination(page, size);
        if (minRating != null
                && (minRating.compareTo(BigDecimal.ZERO) < 0 || minRating.compareTo(MAX_RATING) > 0)) {
            throw new IllegalArgumentException("minRating must be between 0 and 5");
        }
        AgentDirectorySort parsedSort = AgentDirectorySort.fromParam(sort);
        Page<AgentDirectoryItemResponse> result = agentDirectoryRepository.findAgents(
                minRating, parsedSort, PageRequest.of(page, size));
        return PageResponse.from(result);
    }

    public AgentProfileResponse getAgentProfile(Long agentId, int page, int size) {
        validatePagination(page, size);
        AgentDirectoryItemResponse agent = agentDirectoryRepository.findAgentById(agentId)
                .orElseThrow(() -> new ResourceNotFoundException("Agent " + agentId + " not found"));

        Page<Review> reviewPage = reviewRepository.findByAgentIdOrderByCreatedAtDescIdDesc(
                agentId, PageRequest.of(page, size));
        List<Review> reviews = reviewPage.getContent();

        Map<Long, String> reviewerNames;
        if (reviews.isEmpty()) {
            reviewerNames = Map.of();
        } else {
            List<Long> reviewerIds = reviews.stream()
                    .map(Review::getReviewerId)
                    .distinct()
                    .toList();
            reviewerNames = userService.findEnabledUsernamesByIds(reviewerIds);
        }

        Page<AgentReviewItemResponse> mapped = reviewPage.map(review -> new AgentReviewItemResponse(
                review.getId(),
                review.getReviewerId(),
                sanitizeReviewerName(review.getReviewerId(), reviewerNames.get(review.getReviewerId())),
                review.getRating(),
                review.getComment(),
                review.getCreatedAt()));

        return new AgentProfileResponse(
                agent.id(),
                agent.username(),
                agent.phone(),
                agent.averageRating(),
                agent.reviewCount(),
                PageResponse.from(mapped));
    }

    private void validatePagination(int page, int size) {
        if (page < 0) {
            throw new IllegalArgumentException("Page must be greater than or equal to 0");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new IllegalArgumentException("Size must be between 1 and " + MAX_PAGE_SIZE);
        }
    }

    private String sanitizeReviewerName(Long reviewerId, String username) {
        if (username == null) {
            return "Tenant #" + reviewerId;
        }
        String trimmed = username.trim();
        if (trimmed.isEmpty() || trimmed.contains("@")) {
            return "Tenant #" + reviewerId;
        }
        return trimmed;
    }
}
