package com.sakan.openapi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.tags.IntegrationTest;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Iterator;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/**
 * M1-P1-18 / M1-P2-06: Verifies that {@code docs/openapi.json} stays in sync with all live
 * Spring controllers exposed at {@code /v3/api-docs}.
 *
 * <p>Run with {@code -Dsakan.openapi.update=true} to regenerate {@code docs/openapi.json}.
 */
@IntegrationTest
class OpenApiSpecSyncIT extends AbstractIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Test
    @DisplayName("docs/openapi.json matches live /v3/api-docs paths and operations")
    void openApiSnapshotMatchesLiveControllers() throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).build();
        String liveJson = mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString(StandardCharsets.UTF_8);

        ObjectMapper mapper = new ObjectMapper().enable(SerializationFeature.INDENT_OUTPUT);
        JsonNode liveTree = mapper.readTree(liveJson);
        Path specPath = Path.of("..", "docs", "openapi.json").normalize();

        if (Boolean.getBoolean("sakan.openapi.update")) {
            Files.createDirectories(specPath.getParent());
            Files.writeString(specPath, mapper.writeValueAsString(liveTree) + "\n", StandardCharsets.UTF_8);
        }

        assertThat(specPath).exists();
        JsonNode committedTree = mapper.readTree(Files.readString(specPath, StandardCharsets.UTF_8));

        Set<String> liveOps = extractOperations(liveTree);
        Set<String> committedOps = extractOperations(committedTree);

        assertThat(committedOps)
                .as("docs/openapi.json is out of date; regenerate with -Dsakan.openapi.update=true")
                .isEqualTo(liveOps);
    }

    private static Set<String> extractOperations(JsonNode root) {
        Set<String> ops = new TreeSet<>();
        JsonNode paths = root.path("paths");
        Iterator<String> pathNames = paths.fieldNames();
        while (pathNames.hasNext()) {
            String path = pathNames.next();
            JsonNode methods = paths.path(path);
            Iterator<String> methodNames = methods.fieldNames();
            while (methodNames.hasNext()) {
                String method = methodNames.next();
                if (!method.startsWith("x-") && !method.equals("parameters")) {
                    ops.add(method.toUpperCase() + " " + path);
                }
            }
        }
        return ops;
    }
}
