package com.sakan.roommate.repository;

import java.time.Instant;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.sakan.roommate.domain.RoommateMessage;

public interface RoommateMessageRepository extends JpaRepository<RoommateMessage, Long> {

    Page<RoommateMessage> findByConversationIdOrderBySentAtDescIdDesc(Long conversationId, Pageable pageable);

    long countBySenderIdAndSentAtGreaterThanEqual(Long senderId, Instant since);

    @Query("select m from RoommateMessage m where m.conversation.id = :conversationId and m.senderId <> :userId and m.id > :afterId order by m.id")
    java.util.List<RoommateMessage> findUnreadAfter(
            @Param("conversationId") Long conversationId,
            @Param("userId") Long userId,
            @Param("afterId") Long afterId);
}
