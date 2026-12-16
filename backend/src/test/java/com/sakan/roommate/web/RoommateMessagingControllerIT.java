package com.sakan.roommate.web;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.TestUserFixtures;
import com.sakan.support.tags.RegressionTest;

@AutoConfigureMockMvc
@Transactional
class RoommateMessagingControllerIT extends AbstractIntegrationTest {

    private static final long SENDER_ID = 980_501L;
    private static final long RECIPIENT_ID = 980_502L;
    private static final long OUTSIDER_ID = 980_503L;
    private static final long NO_PROFILE_ID = 980_504L;
    private static final String BASE_URL = "/api/roommates";

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    private long cityId;

    @BeforeEach
    void setUp() {
        TestUserFixtures.ensureUsers(jdbc, SENDER_ID, RECIPIENT_ID, OUTSIDER_ID, NO_PROFILE_ID);
        cityId = jdbc.queryForObject(
                "SELECT id FROM location WHERE location_type = 'CITY' ORDER BY id LIMIT 1", Long.class);
    }

    @Test
    @RegressionTest
    void sendRequiresProfilesAndRejectsSelfMessaging() throws Exception {
        mvc.perform(post(BASE_URL + "/messages")
                        .with(user(String.valueOf(SENDER_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recipientId\":" + RECIPIENT_ID + ",\"body\":\"Hello\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        createProfile(SENDER_ID);
        createProfile(RECIPIENT_ID);
        mvc.perform(post(BASE_URL + "/messages")
                        .with(user(String.valueOf(SENDER_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recipientId\":" + SENDER_ID + ",\"body\":\"Hello\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mvc.perform(post(BASE_URL + "/messages")
                        .with(user(String.valueOf(SENDER_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recipientId\":" + NO_PROFILE_ID + ",\"body\":\"Hello\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @RegressionTest
    void messagingInboxReadReceiptsAndParticipantAuthorization() throws Exception {
        createProfile(SENDER_ID);
        createProfile(RECIPIENT_ID);
        String sendBody = "{\"recipientId\":" + RECIPIENT_ID + ",\"body\":\"Hello roommate\"}";

        var sent = mvc.perform(post(BASE_URL + "/messages")
                        .with(user(String.valueOf(SENDER_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(sendBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.senderId").value(SENDER_ID))
                .andExpect(jsonPath("$.body").value("Hello roommate"))
                .andReturn();
        long conversationId = ((Number) com.jayway.jsonpath.JsonPath.read(
                sent.getResponse().getContentAsString(), "$.conversationId")).longValue();

        mvc.perform(get(BASE_URL + "/conversations")
                        .with(user(String.valueOf(RECIPIENT_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].unreadCount").value(1))
                .andExpect(jsonPath("$.content[0].lastMessage.body").value("Hello roommate"));

        mvc.perform(get(BASE_URL + "/conversations/" + conversationId + "/messages")
                        .with(user(String.valueOf(OUTSIDER_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));

        mvc.perform(patch(BASE_URL + "/conversations/" + conversationId + "/read")
                        .with(user(String.valueOf(RECIPIENT_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isNoContent());
        mvc.perform(get(BASE_URL + "/conversations")
                        .with(user(String.valueOf(RECIPIENT_ID)).roles("BUYER_TENANT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].unreadCount").value(0));

        mvc.perform(post(BASE_URL + "/messages")
                        .with(user(String.valueOf(RECIPIENT_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"recipientId\":" + SENDER_ID + ",\"body\":\"Thanks\"}"))
                .andExpect(status().isCreated());

        for (int page = 0; page < 2; page++) {
            mvc.perform(get(BASE_URL + "/conversations/" + conversationId + "/messages")
                            .param("page", String.valueOf(page)).param("size", "1")
                            .with(user(String.valueOf(RECIPIENT_ID)).roles("BUYER_TENANT")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.size").value(1));
        }
    }

    @Test
    @RegressionTest
    void sixthMessageWithinOneMinuteReturns429() throws Exception {
        createProfile(SENDER_ID);
        createProfile(RECIPIENT_ID);
        String body = "{\"recipientId\":" + RECIPIENT_ID + ",\"body\":\"Hello\"}";
        for (int i = 0; i < 5; i++) {
            mvc.perform(post(BASE_URL + "/messages")
                            .with(user(String.valueOf(SENDER_ID)).roles("BUYER_TENANT"))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isCreated());
        }
        mvc.perform(post(BASE_URL + "/messages")
                        .with(user(String.valueOf(SENDER_ID)).roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isTooManyRequests())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(429));
    }

    private void createProfile(long userId) {
        jdbc.update("""
                INSERT INTO roommate_profile
                    (tenant_id, city_id, budget_min, budget_max, budget_currency, move_in_date, active)
                VALUES (?, ?, 1000, 5000, 'EGP', CURRENT_DATE, TRUE)
                """, userId, cityId);
    }
}
