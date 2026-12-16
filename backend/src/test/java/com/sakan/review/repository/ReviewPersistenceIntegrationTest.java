package com.sakan.review.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.review.domain.Review;
import com.sakan.review.service.JdbcAgentRatingStore;
import com.sakan.support.AbstractIntegrationTest;

@Transactional
class ReviewPersistenceIntegrationTest extends AbstractIntegrationTest {

    @Autowired private ReviewRepository reviewRepository;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private JdbcAgentRatingStore agentRatingStore;

    @Test
    void v37PersistsOneReviewPerContractAndEnforcesRatingRange() {
        Long reviewerId = createUser("reviewer-v37", "reviewer-v37@example.test");
        Long agentId = createUser("agent-v37", "agent-v37@example.test");
        jdbcTemplate.update("insert into agent_profile (user_id) values (?)", agentId);
        jdbcTemplate.update("""
                insert into contract (offer_id, property_id, owner_id, tenant_id, start_date, end_date,
                    monthly_rent, currency, status)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, 93001L, 93001L, agentId, reviewerId, LocalDate.now(), LocalDate.now().plusMonths(1),
                new BigDecimal("1000.00"), "EGP", "COMPLETED");
        Long contractId = jdbcTemplate.queryForObject(
                "select id from contract where offer_id = ?", Long.class, 93001L);

        Review review = newReview(reviewerId, agentId, contractId, 5);
        reviewRepository.saveAndFlush(review);

        assertThat(reviewRepository.countByAgentId(agentId)).isEqualTo(1);
        assertThat(reviewRepository.averageRatingByAgentId(agentId)).isEqualTo(5.0);
        assertThatThrownBy(() -> reviewRepository.saveAndFlush(newReview(reviewerId, agentId, contractId, 4)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void databaseRejectsRatingAboveFive() {
        Long reviewerId = createUser("rating-reviewer-v37", "rating-reviewer-v37@example.test");
        Long agentId = createUser("rating-agent-v37", "rating-agent-v37@example.test");
        jdbcTemplate.update("insert into agent_profile (user_id) values (?)", agentId);
        jdbcTemplate.update("""
                insert into contract (offer_id, property_id, owner_id, tenant_id, start_date, end_date,
                    monthly_rent, currency, status)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, 93002L, 93002L, agentId, reviewerId, LocalDate.now(), LocalDate.now().plusMonths(1),
                new BigDecimal("1000.00"), "EGP", "COMPLETED");
        Long contractId = jdbcTemplate.queryForObject(
                "select id from contract where offer_id = ?", Long.class, 93002L);

        assertThatThrownBy(() -> jdbcTemplate.update(
                "insert into review (reviewer_id, agent_id, contract_id, rating) values (?, ?, ?, ?)",
                reviewerId, agentId, contractId, 6))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void agentRatingStoreLocksAndPersistsAggregateSummary() {
        Long agentId = createUser("aggregate-agent-v37", "aggregate-agent-v37@example.test");
        jdbcTemplate.update("insert into agent_profile (user_id) values (?)", agentId);

        assertThat(agentRatingStore.hasProfile(agentId)).isTrue();
        agentRatingStore.lockProfile(agentId);
        agentRatingStore.updateRating(agentId, new BigDecimal("4.33"), 3L);

        assertThat(jdbcTemplate.queryForObject(
                "select avg_rating from agent_profile where user_id = ?", BigDecimal.class, agentId))
                .isEqualByComparingTo("4.33");
        assertThat(jdbcTemplate.queryForObject(
                "select review_count from agent_profile where user_id = ?", Integer.class, agentId))
                .isEqualTo(3);
    }

    private Long createUser(String username, String email) {
        return jdbcTemplate.queryForObject("""
                insert into users (username, email, password_hash, auth_provider)
                values (?, ?, 'test-hash', 'LOCAL') returning id
                """, Long.class, username, email);
    }

    private Review newReview(Long reviewerId, Long agentId, Long contractId, int rating) {
        Review review = new Review();
        review.setReviewerId(reviewerId);
        review.setAgentId(agentId);
        review.setContractId(contractId);
        review.setRating(rating);
        return review;
    }
}
