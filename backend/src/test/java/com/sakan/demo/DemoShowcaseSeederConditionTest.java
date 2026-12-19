package com.sakan.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.sakan.property.storage.ImageStorage;
import com.sakan.support.tags.UnitTest;
import java.io.IOException;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

@UnitTest
class DemoShowcaseSeederConditionTest {

    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
            .withUserConfiguration(TestConfig.class);

    @Test
    @DisplayName("prod profile with app.demo.showcase-enabled=true registers DemoShowcaseSeeder and image generator")
    void prodProfileEnabled_registersBeans() {
        contextRunner
                .withPropertyValues(
                        "spring.profiles.active=prod",
                        "app.demo.showcase-enabled=true")
                .run(context -> {
                    assertThat(context).hasSingleBean(DemoShowcaseSeeder.class);
                    assertThat(context).hasSingleBean(DemoShowcaseImageGenerator.class);
                });
    }

    @Test
    @DisplayName("test profile never registers DemoShowcaseSeeder even if property is true")
    void testProfile_neverRegistersBeans() {
        contextRunner
                .withPropertyValues(
                        "spring.profiles.active=test",
                        "app.demo.showcase-enabled=true")
                .run(context -> {
                    assertThat(context).doesNotHaveBean(DemoShowcaseSeeder.class);
                    assertThat(context).doesNotHaveBean(DemoShowcaseImageGenerator.class);
                });
    }

    @Test
    @DisplayName("app.demo.showcase-enabled=false disables DemoShowcaseSeeder across non-test profiles")
    void disabledProperty_doesNotRegisterBeans() {
        contextRunner
                .withPropertyValues(
                        "spring.profiles.active=prod",
                        "app.demo.showcase-enabled=false")
                .run(context -> {
                    assertThat(context).doesNotHaveBean(DemoShowcaseSeeder.class);
                    assertThat(context).doesNotHaveBean(DemoShowcaseImageGenerator.class);
                });
    }

    @Test
    @DisplayName("DemoShowcaseImageGenerator uploads via remote ImageStorage and degrades gracefully on IOException")
    void remoteImageStorage_uploadsAndSurvivesFailure() throws Exception {
        ImageStorage remoteStorage = mock(ImageStorage.class);
        UUID expectedUuid = DemoShowcaseImageGenerator.deterministicUuid("maadi-degla-apt-1");
        when(remoteStorage.save(eq(expectedUuid), eq("full"), any())).thenReturn(expectedUuid + "-full.jpg");
        when(remoteStorage.save(eq(expectedUuid), eq("thumb"), any())).thenReturn(expectedUuid + "-thumb.jpg");

        DemoShowcaseImageGenerator generator = new DemoShowcaseImageGenerator(remoteStorage);
        assertThat(generator.isLocalStorage()).isFalse();

        DemoShowcaseImageGenerator.GeneratedImage generated = generator.ensureImage(
                "maadi-degla-apt-1", "Maadi Apt", "RENT • EGP", 0);
        assertThat(generated.fullKey()).isEqualTo(expectedUuid + "-full.jpg");
        assertThat(generated.thumbKey()).isEqualTo(expectedUuid + "-thumb.jpg");
        assertThat(generated.fileSize()).isGreaterThan(1024L);
        verify(remoteStorage, times(1)).save(eq(expectedUuid), eq("full"), any());
        verify(remoteStorage, times(1)).save(eq(expectedUuid), eq("thumb"), any());

        // Simulate transient Supabase outage — must not throw and crash startup
        ImageStorage failingStorage = mock(ImageStorage.class);
        when(failingStorage.save(any(), any(), any())).thenThrow(new IOException("Supabase 503"));
        DemoShowcaseImageGenerator resilient = new DemoShowcaseImageGenerator(failingStorage);

        DemoShowcaseImageGenerator.GeneratedImage fallback = resilient.ensureImage(
                "maadi-degla-apt-1", "Maadi Apt", "RENT • EGP", 0);
        assertThat(fallback.fullKey()).isEqualTo(expectedUuid + "-full.jpg");
        assertThat(fallback.fileSize()).isEqualTo(1024L);
    }

    @Configuration
    @Import({DemoShowcaseSeeder.class, DemoShowcaseImageGenerator.class})
    static class TestConfig {
        @Bean
        JdbcTemplate jdbcTemplate() {
            return mock(JdbcTemplate.class);
        }

        @Bean
        PasswordEncoder passwordEncoder() {
            return mock(PasswordEncoder.class);
        }

        @Bean
        ImageStorage imageStorage() {
            return mock(ImageStorage.class);
        }
    }
}
