package com.sakan.roommate.dto;

import java.util.Locale;

/**
 * Candidate search scope for {@code GET /api/roommates/suggestions} (SCRUM-337).
 */
public enum SuggestionScope {
    CITY,
    ALL;

    /**
     * Parses a raw query param value. {@code null} defaults to {@link #CITY};
     * blank or unknown non-null values throw {@link IllegalArgumentException} (400 Bad Request).
     */
    public static SuggestionScope fromRaw(String raw) {
        if (raw == null) {
            return CITY;
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "city" -> CITY;
            case "all" -> ALL;
            default -> throw new IllegalArgumentException("scope must be 'city' or 'all'");
        };
    }
}
