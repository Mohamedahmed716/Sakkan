package com.sakan.review.repository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.sakan.review.dto.AgentDirectoryItemResponse;
import com.sakan.review.dto.AgentDirectorySort;

@Repository
public class JdbcAgentDirectoryRepository implements AgentDirectoryRepository {

    private static final String FROM_CLAUSE = """
            FROM users u
            JOIN user_roles ur ON ur.user_id = u.id
            JOIN roles r ON r.id = ur.role_id AND r.name = 'AGENT'
            LEFT JOIN agent_profile ap ON ap.user_id = u.id
            WHERE u.enabled = TRUE
            """;

    private static final String SELECT_COLUMNS = """
            SELECT u.id, u.username, u.phone,
                   COALESCE(ap.avg_rating, 0.00) AS avg_rating,
                   COALESCE(ap.review_count, 0) AS review_count
            """;

    private final JdbcTemplate jdbcTemplate;

    public JdbcAgentDirectoryRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public Optional<AgentDirectoryItemResponse> findAgentById(Long agentId) {
        String sql = SELECT_COLUMNS + FROM_CLAUSE + " AND u.id = ?";
        List<AgentDirectoryItemResponse> rows = jdbcTemplate.query(
                sql,
                (rs, rowNum) -> mapRow(rs),
                agentId);
        return rows.stream().findFirst();
    }

    @Override
    public Page<AgentDirectoryItemResponse> findAgents(
            BigDecimal minRating,
            AgentDirectorySort sort,
            Pageable pageable) {
        StringBuilder filter = new StringBuilder();
        List<Object> filterParams = new ArrayList<>();
        if (minRating != null && minRating.compareTo(BigDecimal.ZERO) > 0) {
            filter.append(" AND ap.avg_rating >= ?");
            filterParams.add(minRating);
        }

        String countSql = "SELECT COUNT(*) " + FROM_CLAUSE + filter;
        Long totalValue = jdbcTemplate.queryForObject(countSql, Long.class, filterParams.toArray());
        long total = totalValue == null ? 0L : totalValue;
        if (total == 0L) {
            return new PageImpl<>(List.of(), pageable, 0L);
        }

        String orderClause = switch (sort) {
            case RATING_DESC -> " ORDER BY COALESCE(ap.avg_rating, 0.00) DESC, COALESCE(ap.review_count, 0) DESC, u.id ASC";
            case RATING_ASC -> " ORDER BY COALESCE(ap.avg_rating, 0.00) ASC, COALESCE(ap.review_count, 0) DESC, u.id ASC";
            case REVIEWS_DESC -> " ORDER BY COALESCE(ap.review_count, 0) DESC, COALESCE(ap.avg_rating, 0.00) DESC, u.id ASC";
        };

        String dataSql = SELECT_COLUMNS + FROM_CLAUSE + filter + orderClause + " LIMIT ? OFFSET ?";
        List<Object> dataParams = new ArrayList<>(filterParams);
        dataParams.add(pageable.getPageSize());
        dataParams.add(pageable.getOffset());

        List<AgentDirectoryItemResponse> items = jdbcTemplate.query(
                dataSql,
                (rs, rowNum) -> mapRow(rs),
                dataParams.toArray());
        return new PageImpl<>(items, pageable, total);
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
