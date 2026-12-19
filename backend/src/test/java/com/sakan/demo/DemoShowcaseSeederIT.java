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
import org.springframework.test.context.TestPropertySource;

/**
 * Verifies that {@link DemoShowcaseSeeder} runs under {@code prod} when
 * {@code app.demo.showcase-enabled=true}, populates realistic interconnected rows across all
 * 10 Sakan modules, writes real JPEG images through {@code ImageStorage}, is strictly idempotent
 * on repeated invocations, and fills in only missing records on a partially seeded database.
 */
@IntegrationTest
@ActiveProfiles("prod")
@TestPropertySource(properties = "app.demo.showcase-enabled=true")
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

    private static final List<String> TABLES = List.of(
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

    @Test
    @DisplayName("prod profile seeds all 10 modules, re-runs cleanly, and recovers missing records on a partially seeded DB")
    void seedsAllModulesIsIdempotentAndRecoversPartialSeed() {
        // Trigger idempotent seed (also runs on ApplicationReadyEvent)
        seeder.seedIfNeeded();

        // Snapshot counts after initial seed
        long[] baseline = snapshotCounts();
        for (int i = 0; i < TABLES.size(); i++) {
            assertThat(baseline[i]).as("Table %s should be seeded", TABLES.get(i)).isGreaterThan(0L);
        }

        // Verify 24 showcase properties (bulk 5,000 mode remains disabled in prod)
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM property WHERE title LIKE 'Demo listing #%'", Long.class))
                .isZero();
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM property", Long.class)).isGreaterThanOrEqualTo(24L);

        // Verify real generated JPEG images exist on disk
        List<String> keys = jdbc.queryForList("SELECT storage_path FROM property_image LIMIT 5", String.class);
        assertThat(keys).isNotEmpty();
        for (String key : keys) {
            assertThat(Files.exists(tempUploads.resolve(key))).as("Expected JPEG file %s on disk", key).isTrue();
        }

        // 1. Re-running on a fully seeded DB must be a strict no-op (0 exceptions, identical counts)
        seeder.seedIfNeeded();
        assertCountsEqual(baseline, "re-seed on full DB");

        // 2. Simulate an already-seeded prod DB (owner_ahmed exists) missing newly added records
        assertThat(jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM users WHERE username = 'owner_ahmed')", Boolean.class))
                .isTrue();

        // Delete a slice across multiple modules while keeping owner_ahmed & existing parents intact
        jdbc.update("DELETE FROM property WHERE title LIKE 'Renovated 2BR Family Apartment%'");
        jdbc.update("DELETE FROM lead WHERE status = 'CLOSED'");
        jdbc.update("DELETE FROM review WHERE comment LIKE '%Alexandria%'");
        jdbc.update("DELETE FROM maintenance_ticket_history WHERE new_status = 'RESOLVED'");
        jdbc.update("DELETE FROM roommate_message WHERE body LIKE '%Degla%'");
        jdbc.update("DELETE FROM payment WHERE status = 'OVERDUE'");
        jdbc.update("DELETE FROM moderation_audit WHERE new_status = 'DISMISSED'");
        jdbc.update("""
                DELETE FROM viewing_slot
                WHERE id IN (
                    SELECT s.id FROM viewing_slot s
                    WHERE NOT EXISTS (SELECT 1 FROM viewing v WHERE v.slot_id = s.id)
                    LIMIT 1
                )
                """);

        // Verify records were actually removed
        long[] afterDelete = snapshotCounts();
        assertThat(afterDelete[TABLES.indexOf("property")]).isEqualTo(baseline[TABLES.indexOf("property")] - 1);
        assertThat(afterDelete[TABLES.indexOf("lead")]).isEqualTo(baseline[TABLES.indexOf("lead")] - 1);
        assertThat(afterDelete[TABLES.indexOf("review")]).isEqualTo(baseline[TABLES.indexOf("review")] - 1);
        assertThat(afterDelete[TABLES.indexOf("payment")]).isLessThan(baseline[TABLES.indexOf("payment")]);

        // Re-run seeder: must insert ONLY the missing records and restore exact baseline counts
        seeder.seedIfNeeded();
        assertCountsEqual(baseline, "recovery after partial deletion");
    }

    private long[] snapshotCounts() {
        long[] counts = new long[TABLES.size()];
        for (int i = 0; i < TABLES.size(); i++) {
            Long cnt = jdbc.queryForObject("SELECT COUNT(*) FROM " + TABLES.get(i), Long.class);
            counts[i] = cnt != null ? cnt : 0L;
        }
        return counts;
    }

    private void assertCountsEqual(long[] expected, String phase) {
        long[] actual = snapshotCounts();
        for (int i = 0; i < TABLES.size(); i++) {
            assertThat(actual[i])
                    .as("Table %s count after %s", TABLES.get(i), phase)
                    .isEqualTo(expected[i]);
        }
    }
}
