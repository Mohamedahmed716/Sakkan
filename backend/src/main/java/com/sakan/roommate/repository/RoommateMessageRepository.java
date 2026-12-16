package com.sakan.roommate.repository;

import java.time.Instant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sakan.roommate.domain.RoommateMessage;

public interface RoommateMessageRepository extends JpaRepository<RoommateMessage, Long> {

    Page<RoommateMessage> findByConversation_IdOrderBySentAtDescIdDesc(Long conversationId, Pageable pageable);

    long countBySenderIdAndSentAtGreaterThanEqual(Long senderId, Instant since);

    long countByConversation_IdAndSenderIdNot(Long conversationId, Long senderId);

    long countByConversation_IdAndSenderIdNotAndIdGreaterThan(Long conversationId, Long senderId, Long id);

    java.util.Optional<RoommateMessage> findTopByConversation_IdAndIdGreaterThanOrderByIdDesc(Long conversationId, Long id);

    java.util.Optional<RoommateMessage> findTopByConversation_IdOrderByIdDesc(Long conversationId);

    @Query("select m from RoommateMessage m where m.conversation.id = :conversationId and m.senderId <> :userId and m.id > :afterId order by m.id")
    java.util.List<RoommateMessage> findUnreadAfter(
            @Param("conversationId") Long conversationId,
            @Param("userId") Long userId,
            @Param("afterId") Long afterId);
}
