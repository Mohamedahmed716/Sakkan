package com.sakan.review.dto;

import java.util.Locale;

public enum AgentDirectorySort {
    RATING_DESC,
    RATING_ASC,
    REVIEWS_DESC;

    public static AgentDirectorySort fromParam(String raw) {
        if (raw == null || raw.isBlank()) {
            return RATING_DESC;
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "rating,desc", "rating" -> RATING_DESC;
            case "rating,asc" -> RATING_ASC;
            case "reviews,desc", "reviews" -> REVIEWS_DESC;
            default -> throw new IllegalArgumentException("Unsupported sort: " + raw);
        };
    }
}
