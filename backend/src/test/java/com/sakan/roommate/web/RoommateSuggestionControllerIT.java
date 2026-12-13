package com.sakan.roommate.web;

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

import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.TestUserFixtures;
import com.sakan.support.security.EndpointSecurityAssertions;
import com.sakan.support.security.Role;
import com.sakan.support.tags.IntegrationTest;
import com.sakan.support.tags.RegressionTest;

@RegressionTest
@IntegrationTest
@Transactional
class RoommateSuggestionControllerIT extends AbstractIntegrationTest {

    private static final String PROFILE_URL = "/api/roommates/profile";
    private static final String SUGGESTIONS_URL = "/api/roommates/suggestions";
    private static final String ACTIVE_URL = "/api/roommates/profile/me/active";

    private static final long CALLER_ID = 851L;
    private static final long BEST_MATCH_ID = 852L;
    private static final long OTHER_CITY_ID = 853L;
    private static final long DISABLED_USER_ID = 854L;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private MockMvc mvc;
    private long newCairoCityId;
    private long sheikhZayedCityId;

    @BeforeEach
    void setUp() {
        TestUserFixtures.ensureUsers(jdbcTemplate, CALLER_ID, BEST_MATCH_ID, OTHER_CITY_ID, DISABLED_USER_ID);
        newCairoCityId = locationId("CITY", "New Cairo");
        sheikhZayedCityId = locationId("CITY", "Sheikh Zayed City");

        mvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    @DisplayName("Anonymous callers receive 401 on GET /suggestions and PATCH /profile/me/active")
    void anonymousCaller_returns401() throws Exception {
        EndpointSecurityAssertions.assertUnauthorized(mvc, HttpMethod.GET, SUGGESTIONS_URL);
        EndpointSecurityAssertions.assertUnauthorized(mvc, HttpMethod.PATCH, ACTIVE_URL);
    }

    @ParameterizedTest(name = "Non-tenant role {0} receives 403 before validation on suggestions & active toggle")
    @EnumSource(value = Role.class, names = {"OWNER", "AGENT", "MAINTENANCE_STAFF", "ADMIN"})
    @DisplayName("Non-BUYER_TENANT roles receive 403 before body or query param validation")
    void nonTenantRoles_return403BeforeValidation(Role role) throws Exception {
        mvc.perform(get(SUGGESTIONS_URL)
                        .param("page", "abc")
                        .with(user("999").roles(role.name())))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));

        mvc.perform(patch(ACTIVE_URL)
                        .with(csrf())
                        .with(user("999").roles(role.name()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    @DisplayName("End-to-end PostGIS ranking, scope=city vs scope=all, disabled user exclusion, privacy, and pause/unpause toggle")
    void endToEnd_rankingScopeDisabledPrivacyAndPauseToggle() throws Exception {
        LocalDate moveIn = LocalDate.now().plusDays(20);

        // Caller without profile gets 404
        mvc.perform(get(SUGGESTIONS_URL).with(user(String.valueOf(CALLER_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        // Create profiles for all 4 tenants
        createProfile(CALLER_ID, newCairoCityId, "6000.00", "9000.00", moveIn, "[\"NON_SMOKER\",\"TIDY\"]");
        createProfile(BEST_MATCH_ID, newCairoCityId, "6000.00", "9000.00", moveIn, "[\"NON_SMOKER\",\"TIDY\"]");
        createProfile(OTHER_CITY_ID, sheikhZayedCityId, "6000.00", "9000.00", moveIn, "[\"NON_SMOKER\",\"TIDY\"]");
        createProfile(DISABLED_USER_ID, newCairoCityId, "6000.00", "9000.00", moveIn, "[\"NON_SMOKER\",\"TIDY\"]");

        // Disable DISABLED_USER_ID in users table
        jdbcTemplate.update("UPDATE users SET enabled = false WHERE id = ?", DISABLED_USER_ID);

        // Default scope=city: only BEST_MATCH_ID (same city, enabled, active)
        MvcResult cityResult = mvc.perform(get(SUGGESTIONS_URL)
                        .header(HttpHeaders.ACCEPT_LANGUAGE, "ar")
                        .with(user(String.valueOf(CALLER_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tenantId").value(BEST_MATCH_ID))
                .andExpect(jsonPath("$.content[0].displayName").isNotEmpty())
                .andExpect(jsonPath("$.content[0].score.totalScore").value(100))
                .andExpect(jsonPath("$.content[0].score.cityMax").value(35))
                .andExpect(jsonPath("$.content[0].score.budgetMax").value(30))
                .andExpect(jsonPath("$.content[0].score.moveInMax").value(20))
                .andExpect(jsonPath("$.content[0].score.lifestyleMax").value(15))
                .andExpect(jsonPath("$.content[0].score.differentCityCap").value(30))
                .andReturn();

        String body = cityResult.getResponse().getContentAsString();
        assertThat(body).doesNotContain("email").doesNotContain("phone").doesNotContain("@");

        // scope=all: BEST_MATCH_ID first (100), OTHER_CITY_ID second (<= 30, differentCityCapApplied=true)
        mvc.perform(get(SUGGESTIONS_URL)
                        .param("scope", "all")
                        .with(user(String.valueOf(CALLER_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].tenantId").value(BEST_MATCH_ID))
                .andExpect(jsonPath("$.content[1].tenantId").value(OTHER_CITY_ID))
                .andExpect(jsonPath("$.content[1].score.differentCityCapApplied").value(true));

        // BEST_MATCH_ID pauses profile -> hidden from CALLER_ID, tags preserved, and BEST_MATCH_ID can still view suggestions
        mvc.perform(patch(ACTIVE_URL)
                        .with(csrf())
                        .with(user(String.valueOf(BEST_MATCH_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\": false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false))
                .andExpect(jsonPath("$.lifestyleTags.length()").value(2));

        mvc.perform(get(SUGGESTIONS_URL).with(user(String.valueOf(CALLER_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mvc.perform(get(SUGGESTIONS_URL).with(user(String.valueOf(BEST_MATCH_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tenantId").value(CALLER_ID));

        // BEST_MATCH_ID resumes profile -> visible again
        mvc.perform(patch(ACTIVE_URL)
                        .with(csrf())
                        .with(user(String.valueOf(BEST_MATCH_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\": true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));

        mvc.perform(get(SUGGESTIONS_URL).with(user(String.valueOf(CALLER_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].tenantId").value(BEST_MATCH_ID));
    }

    @Test
    @DisplayName("Flyway V71 partial covering indexes exist on roommate_profile")
    void flywayV71_partialCoveringIndexesExistInPostgres() {
        List<String> indexes = jdbcTemplate.queryForList(
                "SELECT indexname FROM pg_indexes WHERE tablename = 'roommate_profile'",
                String.class);

        assertThat(indexes).contains(
                "idx_roommate_profile_active_city_updated",
                "idx_roommate_profile_active_updated");
    }

    private void createProfile(
            long tenantId, long cityId, String min, String max, LocalDate moveIn, String tagsJson) throws Exception {
        String json = """
                {
                  "cityId": %d,
                  "budgetMin": %s,
                  "budgetMax": %s,
                  "budgetCurrency": "EGP",
                  "moveInDate": "%s",
                  "lifestyleTags": %s,
                  "bio": "Roommate test bio"
                }
                """.formatted(cityId, min, max, moveIn, tagsJson);

        mvc.perform(post(PROFILE_URL)
                        .with(csrf())
                        .with(user(String.valueOf(tenantId)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isCreated());
    }

    private long locationId(String type, String nameEn) {
        Long id = jdbcTemplate.queryForObject(
                "SELECT id FROM location WHERE location_type = ? AND name_en = ? LIMIT 1",
                Long.class, type, nameEn);
        assertThat(id).isNotNull();
        return id;
    }
}
