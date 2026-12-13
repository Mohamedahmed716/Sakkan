package com.sakan.roommate.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.sakan.roommate.domain.RoommateProfile;

public interface RoommateProfileRepository extends JpaRepository<RoommateProfile, Long> {

    Optional<RoommateProfile> findByTenantId(Long tenantId);

    boolean existsByTenantId(Long tenantId);

    List<RoommateProfile> findByActiveTrueAndTenantIdNot(Long tenantId);
}
