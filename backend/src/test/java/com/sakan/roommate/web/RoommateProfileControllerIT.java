package com.sakan.roommate.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;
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

import com.jayway.jsonpath.JsonPath;
import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.TestUserFixtures;
import com.sakan.support.security.Role;
import com.sakan.support.tags.RegressionTest;

@Transactional
class RoommateProfileControllerIT extends AbstractIntegrationTest {

    private static final String PROFILE_URL = "/api/roommates/profile";
    private static final String MY_PROFILE_URL = "/api/roommates/profile/me";
    private static final long TENANT_ID = 821L;
    private static final long VALIDATION_TENANT_ID = 822L;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private MockMvc mvc;
    private long cairoGovId;
    private long gizaGovId;
    private long newCairoCityId;
    private long sheikhZayedCityId;

    @BeforeEach
    void setUp() {
        TestUserFixtures.ensureUsers(jdbcTemplate, TENANT_ID, VALIDATION_TENANT_ID);

        cairoGovId = locationId("GOVERNORATE", "Cairo");
        gizaGovId = locationId("GOVERNORATE", "Giza");
        newCairoCityId = locationId("CITY", "New Cairo");
        sheikhZayedCityId = locationId("CITY", "Sheikh Zayed City");

        mvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    static Stream<Arguments> endpoints() {
        return Stream.of(
                Arguments.of(HttpMethod.POST, PROFILE_URL),
                Arguments.of(HttpMethod.GET, MY_PROFILE_URL),
                Arguments.of(HttpMethod.PUT, MY_PROFILE_URL));
    }

    @ParameterizedTest(name = "Anonymous {0} {1} returns 401")
    @MethodSource("endpoints")
    @RegressionTest
    @DisplayName("Anonymous callers receive 401 ProblemDetail on all roommate profile endpoints")
    void anonymousCaller_returns401(HttpMethod method, String url) throws Exception {
        mvc.perform(request(method, url)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401));
    }

    @ParameterizedTest(name = "Non-tenant role {0} receives 403 before validation on all endpoints")
    @EnumSource(value = Role.class, names = {"OWNER", "AGENT", "MAINTENANCE_STAFF", "ADMIN"})
    @RegressionTest
    @DisplayName("Non-BUYER_TENANT roles receive 403 on POST, GET /me, and PUT /me even with invalid request body")
    void nonTenantRoles_return403BeforeValidation(Role role) throws Exception {
        mvc.perform(post(PROFILE_URL)
                        .with(csrf())
                        .with(user("900").roles(role.name()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));

        mvc.perform(get(MY_PROFILE_URL)
                        .with(user("900").roles(role.name())))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));

        mvc.perform(put(MY_PROFILE_URL)
                        .with(csrf())
                        .with(user("900").roles(role.name()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    @RegressionTest
    @DisplayName("BUYER_TENANT full CRUD lifecycle: 404 before create, 201 create, 409 duplicate, AR localization, 200 update")
    void buyerTenant_fullLifecycle() throws Exception {
        LocalDate initialDate = LocalDate.now(ZoneOffset.UTC).plusDays(14);
        LocalDate updatedDate = LocalDate.now(ZoneOffset.UTC).plusDays(45);

        mvc.perform(get(MY_PROFILE_URL)
                        .with(user(String.valueOf(TENANT_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404));

        mvc.perform(put(MY_PROFILE_URL)
                        .with(csrf())
                        .with(user(String.valueOf(TENANT_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload(newCairoCityId, "5000", "8000", "EGP", initialDate, "[\"NON_SMOKER\",\"QUIET\"]", "Bio")))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404));

        MvcResult createResult = mvc.perform(post(PROFILE_URL)
                        .with(csrf())
                        .with(user(String.valueOf(TENANT_ID)).roles("BUYER_TENANT"))
                        .header(HttpHeaders.ACCEPT_LANGUAGE, "en")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload(
                                newCairoCityId, "5000.00", "8000.00", "EGP", initialDate,
                                "[\"NON_SMOKER\",\"QUIET\"]", "  Tidy engineering student  ")))
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.LOCATION, MY_PROFILE_URL))
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.tenantId").value(TENANT_ID))
                .andExpect(jsonPath("$.cityId").value(newCairoCityId))
                .andExpect(jsonPath("$.governorateId").value(cairoGovId))
                .andExpect(jsonPath("$.cityName").value("New Cairo"))
                .andExpect(jsonPath("$.budgetMin").value(5000.0))
                .andExpect(jsonPath("$.budgetMax").value(8000.0))
                .andExpect(jsonPath("$.budgetCurrency").value("EGP"))
                .andExpect(jsonPath("$.moveInDate").value(initialDate.toString()))
                .andExpect(jsonPath("$.lifestyleTags", containsInAnyOrder("NON_SMOKER", "QUIET")))
                .andExpect(jsonPath("$.bio").value("Tidy engineering student"))
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.updatedAt").isNotEmpty())
                .andReturn();

        String createdAt = JsonPath.read(createResult.getResponse().getContentAsString(), "$.createdAt");

        mvc.perform(post(PROFILE_URL)
                        .with(csrf())
                        .with(user(String.valueOf(TENANT_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload(newCairoCityId, "5000", "8000", "EGP", initialDate, "[\"NON_SMOKER\"]", "Dup")))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(409));

        mvc.perform(get(MY_PROFILE_URL)
                        .with(user(String.valueOf(TENANT_ID)).roles("BUYER_TENANT"))
                        .header(HttpHeaders.ACCEPT_LANGUAGE, "ar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cityId").value(newCairoCityId))
                .andExpect(jsonPath("$.governorateId").value(cairoGovId))
                .andExpect(jsonPath("$.cityName").value("القاهرة الجديدة"));

        mvc.perform(put(MY_PROFILE_URL)
                        .with(csrf())
                        .with(user(String.valueOf(TENANT_ID)).roles("BUYER_TENANT"))
                        .header(HttpHeaders.ACCEPT_LANGUAGE, "en")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload(
                                sheikhZayedCityId, "120.50", "200.00", "USD", updatedDate,
                                "[\"EARLY_BIRD\",\"WORK_FROM_HOME\"]", "Updated preferences")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cityId").value(sheikhZayedCityId))
                .andExpect(jsonPath("$.governorateId").value(gizaGovId))
                .andExpect(jsonPath("$.cityName").value("Sheikh Zayed City"))
                .andExpect(jsonPath("$.budgetMin").value(120.5))
                .andExpect(jsonPath("$.budgetMax").value(200.0))
                .andExpect(jsonPath("$.budgetCurrency").value("USD"))
                .andExpect(jsonPath("$.moveInDate").value(updatedDate.toString()))
                .andExpect(jsonPath("$.lifestyleTags", containsInAnyOrder("EARLY_BIRD", "WORK_FROM_HOME")))
                .andExpect(jsonPath("$.bio").value("Updated preferences"))
                .andExpect(jsonPath("$.createdAt").value(createdAt));

        MvcResult reloaded = mvc.perform(get(MY_PROFILE_URL)
                        .with(user(String.valueOf(TENANT_ID)).roles("BUYER_TENANT"))
                        .header(HttpHeaders.ACCEPT_LANGUAGE, "en"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cityId").value(sheikhZayedCityId))
                .andExpect(jsonPath("$.budgetCurrency").value("USD"))
                .andExpect(jsonPath("$.bio").value("Updated preferences"))
                .andReturn();

        assertThat((String) JsonPath.read(reloaded.getResponse().getContentAsString(), "$.createdAt"))
                .isEqualTo(createdAt);
    }

    @Test
    @DisplayName("POST /api/roommates/profile rejects invalid budget, past moveInDate, contradictory tags, non-CITY location, and oversized bio with 400")
    void createProfile_invalidPayloads_return400() throws Exception {
        LocalDate futureDate = LocalDate.now(ZoneOffset.UTC).plusDays(10);
        LocalDate pastDate = LocalDate.now(ZoneOffset.UTC).minusDays(1);
        String over500Bio = "a".repeat(501);

        assertBadRequest(payload(newCairoCityId, "9000", "5000", "EGP", futureDate, "[]", "Inverted budget"));
        assertBadRequest(payload(newCairoCityId, "0", "5000", "EGP", futureDate, "[]", "Zero min budget"));
        assertBadRequest(payload(newCairoCityId, "5000", "8000", "EGP", pastDate, "[]", "Past date"));
        assertBadRequest(payload(newCairoCityId, "5000", "8000", "EGP", futureDate, "[\"SMOKER\",\"NON_SMOKER\"]", "Smoke conflict"));
        assertBadRequest(payload(newCairoCityId, "5000", "8000", "EGP", futureDate, "[\"PET_FRIENDLY\",\"NO_PETS\"]", "Pet conflict"));
        assertBadRequest(payload(cairoGovId, "5000", "8000", "EGP", futureDate, "[]", "Governorate instead of city"));
        assertBadRequest(payload(newCairoCityId, "5000", "8000", "EGP", futureDate, "[]", over500Bio));
    }

    private void assertBadRequest(String body) throws Exception {
        mvc.perform(post(PROFILE_URL)
                        .with(csrf())
                        .with(user(String.valueOf(VALIDATION_TENANT_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400));
    }

    private long locationId(String type, String nameEn) {
        Long id = jdbcTemplate.queryForObject(
                "SELECT id FROM location WHERE location_type = ? AND name_en = ?",
                Long.class,
                type,
                nameEn);
        assertThat(id).isNotNull();
        return id;
    }

    private String payload(
            long cityId,
            String budgetMin,
            String budgetMax,
            String currency,
            LocalDate moveInDate,
            String tagsJson,
            String bio) {
        return """
                {
                  "cityId": %d,
                  "budgetMin": %s,
                  "budgetMax": %s,
                  "budgetCurrency": "%s",
                  "moveInDate": "%s",
                  "lifestyleTags": %s,
                  "bio": "%s"
                }
                """.formatted(cityId, budgetMin, budgetMax, currency, moveInDate, tagsJson, bio);
    }
}
