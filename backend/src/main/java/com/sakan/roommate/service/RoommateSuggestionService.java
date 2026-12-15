package com.sakan.roommate.service;

import com.sakan.common.response.PageResponse;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.RoommateSuggestionResponse;
import com.sakan.roommate.dto.UpdateRoommateActiveRequest;

/**
 * Service boundary for ranked roommate suggestions and profile discoverability toggling (FR-43).
 */
public interface RoommateSuggestionService {

    PageResponse<RoommateSuggestionResponse> getSuggestions(
            AuthenticatedUser actor,
            int page,
            int size,
            String scope,
            int minScore,
            String acceptLanguage);

    RoommateProfileResponse setMyProfileActive(
            UpdateRoommateActiveRequest request,
            AuthenticatedUser actor,
            String acceptLanguage);
}
