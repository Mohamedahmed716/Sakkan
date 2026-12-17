package com.sakan.review.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.comparesEqualTo;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.sakan.common.security.AuthenticatedUser;
import com.sakan.review.dto.CreateReviewRequest;
import com.sakan.review.service.ReviewService;
import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.tags.RegressionTest;

@RegressionTest
@Transactional
class AgentDirectoryIntegrationTest extends AbstractIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ReviewService reviewService;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void directorySortedByRatingDescendingWithZeroDefaultAndMinRatingFilter() throws Exception {
        Long unratedAgent = createUser("agent_dir_it_zero", "AGENT", true);
        Long midAgent = createUser("agent_dir_it_mid", "AGENT", true);
        Long highAgent = createUser("agent_dir_it_high", "AGENT", true);
        Long disabledAgent = createUser("agent_dir_it_off", "AGENT", false);

        insertAgentProfile(midAgent, new BigDecimal("3.50"), 2);
        insertAgentProfile(highAgent, new BigDecimal("4.80"), 4);
        insertAgentProfile(disabledAgent, new BigDecimal("5.00"), 10);

        mvc.perform(get("/api/agents/" + unratedAgent))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(unratedAgent))
                .andExpect(jsonPath("$.averageRating").value(comparesEqualTo(0.0)))
                .andExpect(jsonPath("$.reviewCount").value(0))
                .andExpect(jsonPath("$.reviews.content").isEmpty());

        String body = mvc.perform(get("/api/agents").param("size", "50"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(body.indexOf("\"agent_dir_it_high\"")).isLessThan(body.indexOf("\"agent_dir_it_mid\""));
        assertThat(body.indexOf("\"agent_dir_it_mid\"")).isLessThan(body.indexOf("\"agent_dir_it_zero\""));
        assertThat(body).doesNotContain("\"agent_dir_it_off\"");

        String filteredBody = mvc.perform(get("/api/agents").param("minRating", "4.0").param("size", "50"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(filteredBody).contains("\"agent_dir_it_high\"");
        assertThat(filteredBody).doesNotContain("\"agent_dir_it_mid\"");
        assertThat(filteredBody).doesNotContain("\"agent_dir_it_zero\"");

        String zeroFilterBody = mvc.perform(get("/api/agents").param("minRating", "0").param("size", "50"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(zeroFilterBody).contains("\"agent_dir_it_zero\"");
    }

    @Test
    void directoryPaginationWorksDeterministically() throws Exception {
        Long a1 = createUser("agent_dir_pg_1", "AGENT", true);
        Long a2 = createUser("agent_dir_pg_2", "AGENT", true);
        Long a3 = createUser("agent_dir_pg_3", "AGENT", true);

        insertAgentProfile(a1, new BigDecimal("4.90"), 5);
        insertAgentProfile(a2, new BigDecimal("4.90"), 3);
        insertAgentProfile(a3, new BigDecimal("4.70"), 1);

        MvcResult page0 = mvc.perform(get("/api/agents").param("minRating", "4.7").param("page", "0").param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(2))
                .andReturn();

        MvcResult page1 = mvc.perform(get("/api/agents").param("minRating", "4.7").param("page", "1").param("size", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(2))
                .andReturn();

        String p0Body = page0.getResponse().getContentAsString();
        String p1Body = page1.getResponse().getContentAsString();
        assertThat(p0Body.indexOf("\"agent_dir_pg_1\"")).isLessThan(p0Body.indexOf("\"agent_dir_pg_2\""));
        assertThat(p1Body).contains("\"agent_dir_pg_3\"");
    }

    @Test
    void nonAgentAndDisabledAgentReturn404() throws Exception {
        Long tenant = createUser("tenant_dir_it_404", "BUYER_TENANT", true);
        Long disabledAgent = createUser("agent_dir_it_disabled_404", "AGENT", false);

        mvc.perform(get("/api/agents/" + tenant))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        mvc.perform(get("/api/agents/" + disabledAgent))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        mvc.perform(get("/api/agents/9999999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void averageRatingRecalculatesAfterNewReviewAndHistoryIsPaginated() throws Exception {
        Long agentId = createUser("agent_dir_it_recalc", "AGENT", true);
        Long tenantOne = createUser("tenant_dir_it_r1", "BUYER_TENANT", true);
        Long tenantTwo = createUser("tenant_dir_it_r2", "BUYER_TENANT", true);
        insertAgentProfile(agentId, null, 0);

        Long propertyId = createProperty(agentId, agentId);
        Long contractOne = createCompletedContract(95001L, propertyId, agentId, tenantOne);
        Long contractTwo = createCompletedContract(95002L, propertyId, agentId, tenantTwo);

        reviewService.submit(
                new CreateReviewRequest(null, contractOne, 5, "First review"),
                new AuthenticatedUser(tenantOne, Set.of(AuthenticatedUser.BUYER_TENANT)));

        mvc.perform(get("/api/agents/" + agentId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageRating").value(comparesEqualTo(5.0)))
                .andExpect(jsonPath("$.reviewCount").value(1));

        reviewService.submit(
                new CreateReviewRequest(null, contractTwo, 4, "Second review"),
                new AuthenticatedUser(tenantTwo, Set.of(AuthenticatedUser.BUYER_TENANT)));

        jdbcTemplate.update(
                "UPDATE review SET created_at = ? WHERE contract_id = ?",
                java.sql.Timestamp.from(Instant.parse("2026-12-01T10:00:00Z")),
                contractOne);
        jdbcTemplate.update(
                "UPDATE review SET created_at = ? WHERE contract_id = ?",
                java.sql.Timestamp.from(Instant.parse("2026-12-02T10:00:00Z")),
                contractTwo);

        mvc.perform(get("/api/agents/" + agentId).param("page", "0").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.averageRating").value(comparesEqualTo(4.5)))
                .andExpect(jsonPath("$.reviewCount").value(2))
                .andExpect(jsonPath("$.reviews.totalElements").value(2))
                .andExpect(jsonPath("$.reviews.totalPages").value(2))
                .andExpect(jsonPath("$.reviews.content[0].comment").value("Second review"))
                .andExpect(jsonPath("$.reviews.content[0].reviewerName").value("tenant_dir_it_r2"));

        mvc.perform(get("/api/agents/" + agentId).param("page", "1").param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reviews.content[0].comment").value("First review"))
                .andExpect(jsonPath("$.reviews.content[0].reviewerName").value("tenant_dir_it_r1"));
    }

    private Long createUser(String username, String roleName, boolean enabled) {
        Long userId = jdbcTemplate.queryForObject("""
                INSERT INTO users (username, email, phone, password_hash, auth_provider, enabled)
                VALUES (?, ?, '+201000000000', 'test-hash', 'LOCAL', ?)
                RETURNING id
                """, Long.class, username, username + "@sakan.test", enabled);
        jdbcTemplate.update("""
                INSERT INTO user_roles (user_id, role_id)
                SELECT ?, id FROM roles WHERE name = ?
                """, userId, roleName);
        return userId;
    }

    private void insertAgentProfile(Long userId, BigDecimal avgRating, int reviewCount) {
        jdbcTemplate.update(
                "INSERT INTO agent_profile (user_id, avg_rating, review_count) VALUES (?, ?, ?)",
                userId, avgRating, reviewCount);
    }

    private Long createProperty(Long ownerId, Long agentId) {
        Long propertyTypeId = jdbcTemplate.queryForObject(
                "SELECT id FROM property_type ORDER BY id LIMIT 1", Long.class);
        Long locationId = jdbcTemplate.queryForObject(
                "SELECT id FROM location ORDER BY id LIMIT 1", Long.class);
        return jdbcTemplate.queryForObject("""
                INSERT INTO property (owner_id, agent_id, title, purpose, property_type_id, location_id,
                    price, currency, bedrooms, bathrooms, area_sqm, status)
                VALUES (?, ?, 'Directory Test Listing', 'RENT', ?, ?, 5000.00, 'EGP', 2, 1, 120.00, 'PUBLISHED')
                RETURNING id
                """, Long.class, ownerId, agentId, propertyTypeId, locationId);
    }

    private Long createCompletedContract(Long offerId, Long propertyId, Long ownerId, Long tenantId) {
        return jdbcTemplate.queryForObject("""
                INSERT INTO contract (offer_id, property_id, owner_id, tenant_id, start_date, end_date,
                    monthly_rent, currency, status)
                VALUES (?, ?, ?, ?, ?, ?, 5000.00, 'EGP', 'COMPLETED')
                RETURNING id
                """, Long.class, offerId, propertyId, ownerId, tenantId,
                LocalDate.now().minusMonths(2), LocalDate.now().minusDays(1));
    }
}
