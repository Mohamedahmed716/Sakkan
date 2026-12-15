package com.sakan.roommate.service;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.stereotype.Component;

import com.sakan.user.service.UserService;

/**
 * Adapter implementing {@link RoommateUserLookup} via {@link UserService#findEnabledUsernamesByIds(Collection)}.
 * Sanitizes blank or email-like usernames to {@code "Tenant #<id>"} so PII never leaks.
 */
@Component
public class UserServiceRoommateUserLookup implements RoommateUserLookup {

    private final UserService userService;

    public UserServiceRoommateUserLookup(UserService userService) {
        this.userService = userService;
    }

    @Override
    public Map<Long, String> findEnabledDisplayNames(Collection<Long> tenantIds) {
        if (tenantIds == null || tenantIds.isEmpty()) {
            return Map.of();
        }
        Map<Long, String> raw = userService.findEnabledUsernamesByIds(tenantIds);
        if (raw == null || raw.isEmpty()) {
            return Map.of();
        }
        Map<Long, String> sanitized = new LinkedHashMap<>(raw.size());
        for (Map.Entry<Long, String> entry : raw.entrySet()) {
            Long id = entry.getKey();
            sanitized.put(id, sanitizeDisplayName(id, entry.getValue()));
        }
        return sanitized;
    }

    private static String sanitizeDisplayName(Long tenantId, String username) {
        if (username == null) {
            return fallback(tenantId);
        }
        String trimmed = username.trim();
        if (trimmed.isEmpty() || trimmed.contains("@")) {
            return fallback(tenantId);
        }
        return trimmed;
    }

    private static String fallback(Long tenantId) {
        return "Tenant #" + tenantId;
    }
}
