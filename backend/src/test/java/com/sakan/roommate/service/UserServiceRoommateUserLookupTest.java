package com.sakan.roommate.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.sakan.support.tags.RegressionTest;
import com.sakan.support.tags.UnitTest;
import com.sakan.user.service.UserService;

@RegressionTest
@UnitTest
class UserServiceRoommateUserLookupTest {

    private UserService userService;
    private UserServiceRoommateUserLookup lookup;

    @BeforeEach
    void setUp() {
        userService = mock(UserService.class);
        lookup = new UserServiceRoommateUserLookup(userService);
    }

    @Test
    @DisplayName("findEnabledDisplayNames returns empty map and skips UserService on null or empty input")
    void findEnabledDisplayNames_emptyOrNullInput_skipsUserService() {
        assertThat(lookup.findEnabledDisplayNames(null)).isEmpty();
        assertThat(lookup.findEnabledDisplayNames(List.of())).isEmpty();
        verifyNoInteractions(userService);
    }

    @Test
    @DisplayName("findEnabledDisplayNames maps safe usernames and sanitizes blank or email-like usernames to Tenant #id")
    void findEnabledDisplayNames_sanitizesBlankAndEmailLikeUsernames() {
        List<Long> ids = List.of(10L, 20L, 30L, 40L);
        when(userService.findEnabledUsernamesByIds(ids)).thenReturn(Map.of(
                10L, "sara_m",
                20L, "   ",
                30L, "private.user@example.com"));

        Map<Long, String> result = lookup.findEnabledDisplayNames(ids);

        // Tenant 40 is disabled/missing -> omitted from map
        assertThat(result).containsOnlyKeys(10L, 20L, 30L);
        assertThat(result.get(10L)).isEqualTo("sara_m");
        assertThat(result.get(20L)).isEqualTo("Tenant #20");
        assertThat(result.get(30L)).isEqualTo("Tenant #30");
    }
}
