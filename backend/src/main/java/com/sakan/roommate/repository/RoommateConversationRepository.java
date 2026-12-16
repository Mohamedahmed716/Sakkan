package com.sakan.roommate.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sakan.roommate.domain.RoommateConversation;

public interface RoommateConversationRepository extends JpaRepository<RoommateConversation, Long> {

    Optional<RoommateConversation> findByParticipantLowIdAndParticipantHighId(Long lowId, Long highId);

    @Query("""
            select c from RoommateConversation c
            where c.participantLowId = :userId or c.participantHighId = :userId
            order by coalesce(c.lastMessageAt, c.createdAt) desc, c.id desc
            """)
    Page<RoommateConversation> findForParticipant(@Param("userId") Long userId, Pageable pageable);

    @Query("select c from RoommateConversation c where c.id = :id and (c.participantLowId = :userId or c.participantHighId = :userId)")
    Optional<RoommateConversation> findForParticipantById(@Param("id") Long id, @Param("userId") Long userId);

    List<RoommateConversation> findByParticipantLowIdOrParticipantHighId(Long lowId, Long highId);
}
