package com.sakan.roommate.repository;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sakan.roommate.domain.RoommateProfile;

public interface RoommateProfileRepository extends JpaRepository<RoommateProfile, Long> {

    Optional<RoommateProfile> findByTenantId(Long tenantId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from RoommateProfile p where p.tenantId = :tenantId")
    Optional<RoommateProfile> findByTenantIdForUpdate(@Param("tenantId") Long tenantId);

    boolean existsByTenantId(Long tenantId);

    List<RoommateProfile> findByActiveTrueAndTenantIdNot(Long tenantId);
}
