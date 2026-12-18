package com.sakan.user.service;

import com.sakan.common.security.ActiveUserAuthoritiesResolver;
import com.sakan.user.domain.Role;
import com.sakan.user.repository.UserRepository;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Resolves live DB enabled status and roles for JWT authentication (M1-P1-04). */
@Component
public class UserActiveAuthoritiesResolver implements ActiveUserAuthoritiesResolver {

    private final UserRepository userRepository;

    public UserActiveAuthoritiesResolver(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Resolution> resolve(long userId) {
        return userRepository.findById(userId)
                .map(user -> new Resolution(
                        true,
                        user.isEnabled(),
                        user.getRoles().stream()
                                .map(Role::getName)
                                .map(Enum::name)
                                .collect(Collectors.toSet())));
    }
}
