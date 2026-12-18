package com.sakan.review.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

import com.sakan.review.domain.Review;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    boolean existsByViewingId(Long viewingId);

    boolean existsByContractId(Long contractId);

    long countByAgentId(Long agentId);

    Page<Review> findByAgentIdOrderByCreatedAtDescIdDesc(Long agentId, Pageable pageable);

    @Query("select avg(r.rating) from Review r where r.agentId = :agentId")
    Double averageRatingByAgentId(@Param("agentId") Long agentId);

    @Query("select r.viewingId from Review r where r.reviewerId = :reviewerId and r.viewingId is not null")
    List<Long> findReviewedViewingIdsByReviewerId(@Param("reviewerId") Long reviewerId);
}
