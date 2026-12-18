package com.sakan.viewing.repository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sakan.viewing.domain.Viewing;
import com.sakan.viewing.domain.ViewingStatus;

/** Repository for {@link Viewing} appointments. */
public interface ViewingRepository extends JpaRepository<Viewing, Long> {

    boolean existsBySlotIdAndStatusIn(Long slotId, Collection<ViewingStatus> statuses);

    long countBySlotIdAndStatusIn(Long slotId, Collection<ViewingStatus> statuses);

    Page<Viewing> findByBuyerId(Long buyerId, Pageable pageable);

    Page<Viewing> findByBuyerIdAndStatus(Long buyerId, ViewingStatus status, Pageable pageable);

    Page<Viewing> findByPropertyIdIn(Collection<Long> propertyIds, Pageable pageable);

    Page<Viewing> findByPropertyIdInAndStatus(Collection<Long> propertyIds, ViewingStatus status, Pageable pageable);

    @Query("""
            SELECT v FROM Viewing v
            WHERE v.buyerId = :buyerId OR v.propertyId IN :propertyIds
            """)
    Page<Viewing> findByBuyerIdOrPropertyIdIn(
            @Param("buyerId") Long buyerId,
            @Param("propertyIds") Collection<Long> propertyIds,
            Pageable pageable);

    @Query("""
            SELECT v FROM Viewing v
            WHERE (v.buyerId = :buyerId OR v.propertyId IN :propertyIds)
              AND v.status = :status
            """)
    Page<Viewing> findByBuyerIdOrPropertyIdInAndStatus(
            @Param("buyerId") Long buyerId,
            @Param("propertyIds") Collection<Long> propertyIds,
            @Param("status") ViewingStatus status,
            Pageable pageable);

    @Query("""
            SELECT COUNT(v) > 0 FROM Viewing v
            JOIN ViewingSlot s ON s.id = v.slotId
            WHERE v.buyerId = :buyerId
              AND v.status IN :statuses
              AND s.startTime < :endTime
              AND s.endTime > :startTime
            """)
    boolean existsOverlappingActiveViewingForBuyer(
            @Param("buyerId") Long buyerId,
            @Param("startTime") Instant startTime,
            @Param("endTime") Instant endTime,
            @Param("statuses") Collection<ViewingStatus> statuses);

    @Query("""
            SELECT DISTINCT v.slotId FROM Viewing v
            WHERE v.propertyId = :propertyId
              AND v.status IN :statuses
            """)
    List<Long> findOccupiedSlotIdsByPropertyId(
            @Param("propertyId") Long propertyId,
            @Param("statuses") Collection<ViewingStatus> statuses);
}
