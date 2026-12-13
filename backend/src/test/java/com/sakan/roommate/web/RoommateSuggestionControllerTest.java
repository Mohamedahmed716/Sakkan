package com.sakan.roommate.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import com.sakan.common.domain.Currency;
import com.sakan.common.exception.GlobalExceptionHandler;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.response.PageResponse;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.common.security.CurrentUserProvider;
import com.sakan.roommate.domain.LifestyleTag;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.RoommateScoreBreakdown;
import com.sakan.roommate.dto.RoommateSuggestionResponse;
import com.sakan.roommate.dto.UpdateRoommateActiveRequest;
import com.sakan.roommate.service.RoommateSuggestionService;
import com.sakan.support.tags.RegressionTest;
import com.sakan.support.tags.UnitTest;

@RegressionTest
@UnitTest
class RoommateSuggestionControllerTest {

    private static final AuthenticatedUser TENANT =
            new AuthenticatedUser(10L, Set.of(AuthenticatedUser.BUYER_TENANT));

    private RoommateSuggestionService suggestionService;
    private CurrentUserProvider currentUserProvider;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        suggestionService = mock(RoommateSuggestionService.class);
        currentUserProvider = mock(CurrentUserProvider.class);
        when(currentUserProvider.require()).thenReturn(TENANT);

        RoommateSuggestionController controller =
                new RoommateSuggestionController(suggestionService, currentUserProvider);
        mvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("GET /api/roommates/suggestions returns 200 with PageResponse and forwards defaults + Accept-Language")
    void getSuggestions_defaultsAndAcceptLanguage_returns200() throws Exception {
        RoommateSuggestionResponse item = new RoommateSuggestionResponse(
                42L,
                17L,
                "sara_m",
                5L,
                "المعادي",
                new BigDecimal("6000.00"),
                new BigDecimal("9000.00"),
                Currency.EGP,
                LocalDate.of(2027, 2, 1),
                Set.of(LifestyleTag.NON_SMOKER, LifestyleTag.TIDY),
                "Quiet flatmate",
                Instant.parse("2026-12-10T14:30:00Z"),
                new RoommateScoreBreakdown(92, 35, 35, 27, 30, 20, 20, 10, 15, 0, false, 30));

        when(suggestionService.getSuggestions(TENANT, 0, 20, null, 0, "ar"))
                .thenReturn(new PageResponse<>(List.of(item), 0, 20, 1, 1));

        mvc.perform(get("/api/roommates/suggestions").header(HttpHeaders.ACCEPT_LANGUAGE, "ar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].profileId").value(42))
                .andExpect(jsonPath("$.content[0].displayName").value("sara_m"))
                .andExpect(jsonPath("$.content[0].cityName").value("المعادي"))
                .andExpect(jsonPath("$.content[0].score.totalScore").value(92))
                .andExpect(jsonPath("$.content[0].score.cityMax").value(35))
                .andExpect(jsonPath("$.content[0].score.differentCityCap").value(30))
                .andExpect(jsonPath("$.content[0].email").doesNotExist())
                .andExpect(jsonPath("$.content[0].phone").doesNotExist());
    }

    @Test
    @DisplayName("GET /api/roommates/suggestions passes empty ?scope= as empty string (not coerced to city) and returns 400")
    void getSuggestions_blankScopeOrInvalidParam_returns400() throws Exception {
        when(suggestionService.getSuggestions(TENANT, 0, 20, "", 0, null))
                .thenThrow(new IllegalArgumentException("scope must be 'city' or 'all'"));

        mvc.perform(get("/api/roommates/suggestions").param("scope", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        verify(suggestionService).getSuggestions(TENANT, 0, 20, "", 0, null);

        // Non-numeric page hits MethodArgumentTypeMismatchException -> 400
        mvc.perform(get("/api/roommates/suggestions").param("page", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    @DisplayName("GET /api/roommates/suggestions returns 404 ProblemDetail when caller has no roommate profile")
    void getSuggestions_missingProfile_returns404() throws Exception {
        when(suggestionService.getSuggestions(TENANT, 0, 20, null, 0, null))
                .thenThrow(new ResourceNotFoundException("Roommate profile not found"));

        mvc.perform(get("/api/roommates/suggestions"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Roommate profile not found"));
    }

    @Test
    @DisplayName("PATCH /api/roommates/profile/me/active returns 200 with updated RoommateProfileResponse")
    void setMyProfileActive_validBody_returns200() throws Exception {
        RoommateProfileResponse updated = new RoommateProfileResponse(
                1L,
                10L,
                4L,
                1L,
                "New Cairo",
                new BigDecimal("6000.00"),
                new BigDecimal("9000.00"),
                Currency.EGP,
                LocalDate.of(2027, 2, 1),
                Set.of(LifestyleTag.TIDY),
                "Bio",
                false,
                Instant.parse("2026-12-01T10:00:00Z"),
                Instant.parse("2026-12-13T12:00:00Z"));

        when(suggestionService.setMyProfileActive(
                eq(new UpdateRoommateActiveRequest(false)), eq(TENANT), eq("en")))
                .thenReturn(updated);

        mvc.perform(patch("/api/roommates/profile/me/active")
                        .header(HttpHeaders.ACCEPT_LANGUAGE, "en")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\": false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.active").value(false));
    }

    @Test
    @DisplayName("PATCH /api/roommates/profile/me/active returns 400 when active field is missing or null")
    void setMyProfileActive_missingActive_returns400() throws Exception {
        mvc.perform(patch("/api/roommates/profile/me/active")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        verifyNoInteractions(suggestionService);
    }

    @Test
    @DisplayName("PATCH /api/roommates/profile/me/active returns 404 when caller has no roommate profile")
    void setMyProfileActive_missingProfile_returns404() throws Exception {
        when(suggestionService.setMyProfileActive(any(), eq(TENANT), any()))
                .thenThrow(new ResourceNotFoundException("Roommate profile not found"));

        mvc.perform(patch("/api/roommates/profile/me/active")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\": true}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }
}
