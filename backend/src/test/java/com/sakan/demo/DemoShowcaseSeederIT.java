package com.sakan.demo;

import static org.assertj.core.api.Assertions.assertThat;

import com.sakan.support.AbstractIntegrationTest;
import com.sakan.support.tags.IntegrationTest;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Verifies that the {@code dev}-only {@link DemoShowcaseSeeder} populates realistic interconnected
 * rows across all 10 Sakan modules, writes real JPEG images to disk, skips the 5,000-row bulk mode
 * by default, and is strictly idempotent on repeated invocations.
 */
@IntegrationTest
@ActiveProfiles("dev")
class DemoShowcaseSeederIT extends AbstractIntegrationTest {

    @TempDir
    static Path tempUploads;

    @DynamicPropertySource
    static void overrideUploadRoot(DynamicPropertyRegistry registry) {
        registry.add("app.images.root", () -> tempUploads.toAbsolutePath().toString());
    }

    @Autowired
    private DemoShowcaseSeeder seeder;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    @DisplayName("dev profile seeds all 10 interconnected modules with real images and is idempotent")
    void seedsAllModulesAndIsIdempotent() {
        // Trigger idempotent seed (also runs on ApplicationReadyEvent)
        seeder.seedIfNeeded();

        List<String> tables = List.of(
                "users",
                "agent_profile",
                "property",
                "property_amenity",
                "property_image",
                "viewing_slot",
                "viewing",
                "offer",
                "contract",
                "payment",
                "maintenance_ticket",
                "maintenance_ticket_history",
                "lead",
                "review",
                "roommate_profile",
                "roommate_profile_tag",
                "roommate_conversation",
                "roommate_message",
                "listing_report",
                "moderation_audit");

        // Snapshot counts after first run
        long[] before = new long[tables.size()];
        for (int i = 0; i < tables.size(); i++) {
            Long cnt = jdbc.queryForObject("SELECT COUNT(*) FROM " + tables.get(i), Long.class);
            assertThat(cnt).as("Table %s should be seeded", tables.get(i)).isNotNull().isGreaterThan(0L);
            before[i] = cnt;
        }

        // Verify 24 showcase properties (bulk 5,000 mode disabled by default)
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM property WHERE title LIKE 'Demo listing #%'", Long.class))
                .isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM property", Long.class)).isGreaterThanOrEqualTo(24L);

        // Verify real generated JPEG images exist on disk
        List<String> keys = jdbc.queryForList("SELECT storage_path FROM property_image LIMIT 5", String.class);
        assertThat(keys).isNotEmpty();
        for (String key : keys) {
            assertThat(Files.exists(tempUploads.resolve(key))).as("Expected JPEG file %s on disk", key).isTrue();
        }

        // Re-running the seeder must be a strict no-op (0 exceptions, identical counts)
        seeder.seedIfNeeded();
        for (int i = 0; i < tables.size(); i++) {
            Long after = jdbc.queryForObject("SELECT COUNT(*) FROM " + tables.get(i), Long.class);
            assertThat(after).as("Table %s count must not change on re-seed", tables.get(i)).isEqualTo(before[i]);
        }
    }
}
