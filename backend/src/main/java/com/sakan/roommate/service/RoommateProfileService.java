package com.sakan.roommate.service;

import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.dto.RoommateProfileResponse;
import com.sakan.roommate.dto.UpsertRoommateProfileRequest;

public interface RoommateProfileService {

    RoommateProfileResponse createProfile(
            UpsertRoommateProfileRequest request,
            AuthenticatedUser actor,
            String acceptLanguage);

    RoommateProfileResponse getMyProfile(AuthenticatedUser actor, String acceptLanguage);

    RoommateProfileResponse updateMyProfile(
            UpsertRoommateProfileRequest request,
            AuthenticatedUser actor,
            String acceptLanguage);

    boolean hasProfile(Long tenantId);
}
