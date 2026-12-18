package com.sakan.common.security;

import java.util.Optional;
import java.util.Set;

/**
 * Decoupled port implemented by the user module so JWT authentication can verify that an account
 * is still enabled and refresh its live DB roles without {@code common} depending on {@code user}.
 */
public interface ActiveUserAuthoritiesResolver {

    record Resolution(boolean found, boolean enabled, Set<String> roleNames) {}

    Optional<Resolution> resolve(long userId);
}
