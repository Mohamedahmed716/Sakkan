package com.sakan.roommate.dto;

import java.time.Instant;

public record RoommateMessageResponse(
        Long id,
        Long conversationId,
        Long senderId,
        String body,
        Instant sentAt) {
}
