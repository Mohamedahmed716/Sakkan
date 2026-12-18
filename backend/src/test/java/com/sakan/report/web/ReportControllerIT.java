package com.sakan.report.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.jayway.jsonpath.JsonPath;
import com.sakan.common.domain.Currency;
import com.sakan.property.domain.Property;
import com.sakan.property.domain.PropertyPurpose;
import com.sakan.property.domain.PropertyStatus;
import com.sakan.property.repository.PropertyRepository;
import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.TestUserFixtures;
import com.sakan.support.security.EndpointSecurityAssertions;
import com.sakan.support.tags.RegressionTest;

import jakarta.persistence.EntityManager;

@Transactional
@RegressionTest
class ReportControllerIT extends AbstractIntegrationTest {

    private static final String REPORTS_URL = "/api/reports";
    private static final String ADMIN_REPORTS_URL = "/api/admin/reports";
    private static final long OWNER_ID = 98101L;
    private static final long REPORTER_ID = 98102L;
    private static final long OTHER_REPORTER_ID = 98103L;
    private static final long ADMIN_ID = 98104L;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private PropertyRepository propertyRepository;

    private MockMvc mvc;
    private Property property;
    private Property secondProperty;

    @BeforeEach
    void setUp() {
        TestUserFixtures.ensureUsers(jdbcTemplate, OWNER_ID, REPORTER_ID, OTHER_REPORTER_ID, ADMIN_ID);
        jdbcTemplate.update(
                "INSERT INTO user_roles (user_id, role_id) SELECT ?, r.id FROM roles r WHERE r.name = 'ADMIN' ON CONFLICT DO NOTHING",
                ADMIN_ID);
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        property = saveProperty("Reported listing A");
        secondProperty = saveProperty("Reported listing B");
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void anyAuthenticatedUserCanReportAListingAndDuplicateOpenReportsConflict() throws Exception {
        MvcResult created = mvc.perform(post(REPORTS_URL)
                        .with(csrf())
                        .with(user(String.valueOf(REPORTER_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportBody(property.getId(), "The listing price appears misleading.")))
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.propertyId").value(property.getId()))
                        .andExpect(jsonPath("$.reporterId").value(REPORTER_ID))
                        .andExpect(jsonPath("$.reason").value("The listing price appears misleading."))
                        .andExpect(jsonPath("$.status").value("OPEN"))
                        .andReturn();

        long reportId = ((Number) JsonPath.read(created.getResponse().getContentAsString(), "$.id")).longValue();
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM listing_report WHERE id = ? AND property_id = ? AND reporter_id = ? AND status = 'OPEN'",
                Integer.class, reportId, property.getId(), REPORTER_ID)).isEqualTo(1);

        mvc.perform(post(REPORTS_URL)
                        .with(csrf())
                        .with(user(String.valueOf(REPORTER_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportBody(property.getId(), "Duplicate report.")))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        mvc.perform(post(REPORTS_URL)
                        .with(csrf())
                        .with(user(String.valueOf(OTHER_REPORTER_ID)).roles("OWNER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportBody(property.getId(), "A different reporter can also submit.")))
                .andExpect(status().isCreated());
    }

    @Test
    void reportReasonIsRequiredAndUnauthenticatedCallIsRejected() throws Exception {
        mvc.perform(post(REPORTS_URL)
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportBody(property.getId(), "A reason.")))
                .andExpect(status().isUnauthorized());

        mvc.perform(post(REPORTS_URL)
                        .with(csrf())
                        .with(user(String.valueOf(REPORTER_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportBody(property.getId(), "  ")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void adminQueueContainsOnlyOpenReportsAndIsPaginated() throws Exception {
        long openReportId = createReport(REPORTER_ID, property.getId(), "Open report");
        long dismissedReportId = createReport(OTHER_REPORTER_ID, secondProperty.getId(), "Dismissed report");

        mvc.perform(patch(ADMIN_REPORTS_URL + "/" + dismissedReportId + "/dismiss")
                        .with(csrf())
                        .with(user(String.valueOf(ADMIN_ID)).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISMISSED"));

        mvc.perform(get(ADMIN_REPORTS_URL + "?page=0&size=1")
                        .with(user(String.valueOf(ADMIN_ID)).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(openReportId))
                .andExpect(jsonPath("$.content[0].reason").value("Open report"))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(1));

        mvc.perform(get(ADMIN_REPORTS_URL + "?status=DISMISSED&page=0&size=10")
                        .with(user(String.valueOf(ADMIN_ID)).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(dismissedReportId))
                .andExpect(jsonPath("$.content[0].status").value("DISMISSED"));

        mvc.perform(get(ADMIN_REPORTS_URL)
                        .with(user(String.valueOf(REPORTER_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isForbidden());

        EndpointSecurityAssertions.assertUnauthorized(mvc, HttpMethod.GET, ADMIN_REPORTS_URL);
    }

    @Test
    void dismissedReportCannotBeRemovedAndLeavesTheListingPublished() throws Exception {
        long reportId = createReport(REPORTER_ID, property.getId(), "Dismiss this report");

        mvc.perform(patch(ADMIN_REPORTS_URL + "/" + reportId + "/dismiss")
                        .with(csrf())
                        .with(user(String.valueOf(ADMIN_ID)).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISMISSED"));

        mvc.perform(patch(ADMIN_REPORTS_URL + "/" + reportId + "/remove")
                        .with(csrf())
                        .with(user(String.valueOf(ADMIN_ID)).roles("ADMIN")))
                .andExpect(status().isConflict());

        assertThat(propertyRepository.findById(property.getId()).orElseThrow().getStatus())
                .isEqualTo(PropertyStatus.PUBLISHED);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM listing_report WHERE id = ?", String.class, reportId))
                .isEqualTo("DISMISSED");
    }

    @Test
    void removingOpenReportArchivesRatherThanDeletesListingAndWritesAuditEvents() throws Exception {
        long reportId = createReport(REPORTER_ID, property.getId(), "Listing is fraudulent");

        mvc.perform(patch(ADMIN_REPORTS_URL + "/" + reportId + "/remove")
                        .with(csrf())
                        .with(user(String.valueOf(ADMIN_ID)).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(reportId))
                .andExpect(jsonPath("$.status").value("REMOVED"));

        assertThat(propertyRepository.findById(property.getId()).orElseThrow().getStatus())
                .isEqualTo(PropertyStatus.ARCHIVED);
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM property WHERE id = ?", Integer.class, property.getId()))
                .isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM moderation_audit WHERE entity_type = 'Property' AND entity_id = ? AND previous_status = 'PUBLISHED' AND new_status = 'ARCHIVED' AND changed_by = ?",
                Integer.class, String.valueOf(property.getId()), "user:" + ADMIN_ID)).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                "SELECT count(*) FROM moderation_audit WHERE entity_type = 'ListingReport' AND entity_id = ? AND previous_status = 'OPEN' AND new_status = 'REMOVED' AND changed_by = ?",
                Integer.class, String.valueOf(reportId), "user:" + ADMIN_ID)).isEqualTo(1);

        mvc.perform(patch(ADMIN_REPORTS_URL + "/" + reportId + "/remove")
                        .with(csrf())
                        .with(user(String.valueOf(ADMIN_ID)).roles("ADMIN")))
                .andExpect(status().isConflict());
    }

    private long createReport(long reporterId, long propertyId, String reason) throws Exception {
        MvcResult result = mvc.perform(post(REPORTS_URL)
                        .with(csrf())
                        .with(user(String.valueOf(reporterId)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportBody(propertyId, reason)))
                .andExpect(status().isCreated())
                .andReturn();
        return ((Number) JsonPath.read(result.getResponse().getContentAsString(), "$.id")).longValue();
    }

    private Property saveProperty(String title) {
        Property saved = new Property();
        saved.setOwnerId(OWNER_ID);
        saved.setTitle(title);
        saved.setPurpose(PropertyPurpose.SALE);
        saved.setPropertyTypeId(1L);
        saved.setLocationId(10L);
        saved.setPrice(new BigDecimal("2500000.00"));
        saved.setCurrency(Currency.EGP);
        saved.setBedrooms(3);
        saved.setBathrooms(2);
        saved.setAreaSqm(new BigDecimal("140.00"));
        saved.setStatus(PropertyStatus.PUBLISHED);
        entityManager.persist(saved);
        return saved;
    }

    private String reportBody(long propertyId, String reason) {
        return """
                {"propertyId": %d, "reason": "%s"}
                """.formatted(propertyId, reason);
    }
}
