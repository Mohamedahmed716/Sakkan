package com.sakan.offer.repository;

import java.util.Collection;
import java.util.List;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sakan.offer.domain.Offer;
import com.sakan.offer.domain.OfferStatus;

public interface OfferRepository extends JpaRepository<Offer, Long> {

    boolean existsByBuyerIdAndPropertyIdAndStatusInAndArchivedFalse(
            Long buyerId, Long propertyId, Collection<OfferStatus> activeStatuses);

    List<Offer> findByBuyerIdAndArchivedFalseOrderByCreatedAtDesc(Long buyerId);

    List<Offer> findByPropertyIdInAndArchivedFalseOrderByCreatedAtDesc(Collection<Long> propertyIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Offer o "
            + "where o.archived = false and o.status in (com.sakan.offer.domain.OfferStatus.PENDING, "
            + "com.sakan.offer.domain.OfferStatus.COUNTERED) and o.expiresAt <= :now "
            + "order by o.expiresAt asc, o.id asc")
    List<Offer> findExpiredOffersForUpdate(@Param("now") java.time.Instant now);
}
