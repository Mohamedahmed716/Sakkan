package com.sakan.review.web;

import static org.hamcrest.Matchers.comparesEqualTo;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.sakan.common.exception.GlobalExceptionHandler;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.response.PageResponse;
import com.sakan.review.dto.AgentDirectoryItemResponse;
import com.sakan.review.dto.AgentProfileResponse;
import com.sakan.review.dto.AgentReviewItemResponse;
import com.sakan.review.service.AgentDirectoryService;
import com.sakan.support.tags.RegressionTest;
import com.sakan.support.tags.UnitTest;

@RegressionTest
@UnitTest
@ExtendWith(MockitoExtension.class)
class AgentDirectoryControllerTest {

    @Mock
    private AgentDirectoryService agentDirectoryService;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.standaloneSetup(new AgentDirectoryController(agentDirectoryService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void getProfileReturnsAgentAndPaginatedReviews() throws Exception {
        AgentReviewItemResponse review = new AgentReviewItemResponse(
                100L, 20L, "salma", 5, "Helpful agent", Instant.parse("2026-12-10T10:00:00Z"));
        AgentProfileResponse profile = new AgentProfileResponse(
                7L,
                "agent_salma",
                "+201012345678",
                new BigDecimal("5.00"),
                1L,
                new PageResponse<>(List.of(review), 0, 10, 1L, 1));
        when(agentDirectoryService.getAgentProfile(7L, 0, 10)).thenReturn(profile);

        mvc.perform(get("/api/agents/7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(7))
                .andExpect(jsonPath("$.username").value("agent_salma"))
                .andExpect(jsonPath("$.averageRating").value(comparesEqualTo(5.0)))
                .andExpect(jsonPath("$.reviewCount").value(1))
                .andExpect(jsonPath("$.reviews.content[0].reviewerName").value("salma"))
                .andExpect(jsonPath("$.reviews.totalElements").value(1));
    }

    @Test
    void getProfileReturns404WhenAgentNotFound() throws Exception {
        when(agentDirectoryService.getAgentProfile(404L, 0, 10))
                .thenThrow(new ResourceNotFoundException("Agent 404 not found"));

        mvc.perform(get("/api/agents/404"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void listAgentsReturnsPageAndForwardsQueryParameters() throws Exception {
        AgentDirectoryItemResponse item = new AgentDirectoryItemResponse(
                7L, "agent_salma", "+201012345678", new BigDecimal("4.50"), 2L);
        when(agentDirectoryService.listAgents(new BigDecimal("4.0"), "rating,desc", 1, 5))
                .thenReturn(new PageResponse<>(List.of(item), 1, 5, 6L, 2));

        mvc.perform(get("/api/agents")
                        .param("minRating", "4.0")
                        .param("sort", "rating,desc")
                        .param("page", "1")
                        .param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(7))
                .andExpect(jsonPath("$.content[0].averageRating").value(comparesEqualTo(4.5)))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(5))
                .andExpect(jsonPath("$.totalElements").value(6))
                .andExpect(jsonPath("$.totalPages").value(2));

        verify(agentDirectoryService).listAgents(new BigDecimal("4.0"), "rating,desc", 1, 5);
    }

    @Test
    void listAgentsReturns400OnInvalidArgumentsOrTypeMismatch() throws Exception {
        when(agentDirectoryService.listAgents(null, "bad,sort", 0, 12))
                .thenThrow(new IllegalArgumentException("Unsupported sort: bad,sort"));

        mvc.perform(get("/api/agents").param("sort", "bad,sort"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mvc.perform(get("/api/agents").param("minRating", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }
}
