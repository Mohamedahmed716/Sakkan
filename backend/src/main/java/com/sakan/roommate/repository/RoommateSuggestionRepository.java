package com.sakan.roommate.repository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sakan.roommate.domain.RoommateProfile;

/**
 * Bounded pre-filtering queries and targeted active-flag updates for roommate suggestions (SCRUM-333).
 * Kept separate from Ali's {@link RoommateProfileRepository} to respect module ownership.
 */
public interface RoommateSuggestionRepository extends JpaRepository<RoommateProfile, Long> {

    @Query("""
            SELECT p.id
            FROM RoommateProfile p
            WHERE p.active = true
              AND p.tenantId <> :tenantId
              AND p.cityId = :cityId
            ORDER BY p.updatedAt DESC, p.id ASC
            """)
    List<Long> findCandidateIdsByCity(
            @Param("tenantId") Long tenantId,
            @Param("cityId") Long cityId,
            Pageable pageable);

    @Query("""
            SELECT p.id
            FROM RoommateProfile p
            WHERE p.active = true
              AND p.tenantId <> :tenantId
              AND p.cityId <> :cityId
            ORDER BY p.updatedAt DESC, p.id ASC
            """)
    List<Long> findCandidateIdsOtherCities(
            @Param("tenantId") Long tenantId,
            @Param("cityId") Long cityId,
            Pageable pageable);

    @Query("""
            SELECT DISTINCT p
            FROM RoommateProfile p
            LEFT JOIN FETCH p.lifestyleTags
            WHERE p.id IN :ids
            """)
    List<RoommateProfile> findAllWithTagsByIdIn(@Param("ids") Collection<Long> ids);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE RoommateProfile p
            SET p.active = :active, p.updatedAt = :updatedAt
            WHERE p.id = :id
            """)
    int updateActiveById(
            @Param("id") Long id,
            @Param("active") boolean active,
            @Param("updatedAt") Instant updatedAt);
}
