package com.sakan.review.web;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.security.EndpointSecurityAssertions;
import com.sakan.support.tags.IntegrationTest;
import com.sakan.support.tags.RegressionTest;

@RegressionTest
@IntegrationTest
@Transactional
class ReviewSecurityIntegrationTest extends AbstractIntegrationTest {

    @Autowired private WebApplicationContext context;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @Test
    void endpointRequiresAuthenticationAndTenantRole() throws Exception {
        EndpointSecurityAssertions.assertUnauthorized(mvc, HttpMethod.POST, "/api/reviews");

        mvc.perform(post("/api/reviews")
                        .with(csrf())
                        .with(user("10").roles("OWNER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"viewingId\":100,\"rating\":5}"))
                .andExpect(status().isForbidden());

        mvc.perform(get("/api/reviews/my/viewings")
                        .with(csrf())
                        .with(user("10").roles("OWNER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void tenantPassesRoleCheckButUnknownViewingReturnsProblemDetailNotFound() throws Exception {
        mvc.perform(post("/api/reviews")
                        .with(csrf())
                        .with(user("10").roles("BUYER_TENANT"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"viewingId\":999999,\"rating\":5}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }
}
