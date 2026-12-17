package com.sakan.review.repository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.sakan.review.dto.AgentDirectoryItemResponse;

@Repository
public class JdbcAgentDirectoryRepository implements AgentDirectoryRepository {

    private static final String BASE_SELECT = """
            SELECT u.id, u.username, u.phone,
                   COALESCE(ap.avg_rating, 0.00) AS avg_rating,
                   COALESCE(ap.review_count, 0) AS review_count
            FROM users u
            JOIN user_roles ur ON ur.user_id = u.id
            JOIN roles r ON r.id = ur.role_id AND r.name = 'AGENT'
            LEFT JOIN agent_profile ap ON ap.user_id = u.id
            WHERE u.id = ? AND u.enabled = TRUE
            """;

    private final JdbcTemplate jdbcTemplate;

    public JdbcAgentDirectoryRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public Optional<AgentDirectoryItemResponse> findAgentById(Long agentId) {
        List<AgentDirectoryItemResponse> rows = jdbcTemplate.query(
                BASE_SELECT,
                (rs, rowNum) -> mapRow(rs),
                agentId);
        return rows.stream().findFirst();
    }

    private AgentDirectoryItemResponse mapRow(ResultSet rs) throws SQLException {
        BigDecimal avg = rs.getBigDecimal("avg_rating");
        BigDecimal normalized = (avg == null ? BigDecimal.ZERO : avg).setScale(2, RoundingMode.HALF_UP);
        return new AgentDirectoryItemResponse(
                rs.getLong("id"),
                rs.getString("username"),
                rs.getString("phone"),
                normalized,
                rs.getLong("review_count"));
    }
}
