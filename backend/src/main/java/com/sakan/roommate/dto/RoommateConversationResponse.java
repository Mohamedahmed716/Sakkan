package com.sakan.roommate.dto;

import java.time.Instant;

public record RoommateConversationResponse(
        Long id,
        Long otherParticipantId,
        RoommateMessageResponse lastMessage,
        long unreadCount,
        Instant lastMessageAt) {
}
