package com.sakan.roommate.service;

import java.util.Collection;
import java.util.Map;

/**
 * Port for resolving safe display names of enabled candidate tenants (SCRUM-333).
 *
 * <p>Talks to the {@code user} module strictly through {@code UserService} (never {@code UserRepository}).
 */
public interface RoommateUserLookup {

    /**
     * Returns a map of {@code tenantId -> safeDisplayName} for enabled users only.
     * Disabled or missing user IDs are omitted from the returned map.
     */
    Map<Long, String> findEnabledDisplayNames(Collection<Long> tenantIds);
}
