package com.sakan.review.service;

import java.math.BigDecimal;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.sakan.common.exception.ResourceNotFoundException;

/** Temporary persistence adapter for the M1-owned base of the Agent Directory profile row. */
@Repository
public class JdbcAgentRatingStore implements AgentRatingStore {

    private final JdbcTemplate jdbcTemplate;

    public JdbcAgentRatingStore(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public boolean hasProfile(Long agentId) {
        Boolean exists = jdbcTemplate.queryForObject(
                "select exists (select 1 from agent_profile where user_id = ?)", Boolean.class, agentId);
        return Boolean.TRUE.equals(exists);
    }

    @Override
    public void lockProfile(Long agentId) {
        java.util.List<Long> profileIds = jdbcTemplate.query(
                "select user_id from agent_profile where user_id = ? for update",
                (resultSet, rowNum) -> resultSet.getLong(1), agentId);
        if (profileIds.isEmpty()) {
            throw new ResourceNotFoundException("Agent profile " + agentId + " not found");
        }
    }

    @Override
    public void updateRating(Long agentId, BigDecimal averageRating, long reviewCount) {
        int updated = jdbcTemplate.update(
                "update agent_profile set avg_rating = ?, review_count = ? where user_id = ?",
                averageRating, reviewCount, agentId);
        if (updated != 1) {
            throw new ResourceNotFoundException("Agent profile " + agentId + " not found");
        }
    }
}
