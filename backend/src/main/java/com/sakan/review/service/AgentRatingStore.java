package com.sakan.review.service;

import java.math.BigDecimal;

public interface AgentRatingStore {
    boolean hasProfile(Long agentId);

    void lockProfile(Long agentId);

    void updateRating(Long agentId, BigDecimal averageRating, long reviewCount);
}
