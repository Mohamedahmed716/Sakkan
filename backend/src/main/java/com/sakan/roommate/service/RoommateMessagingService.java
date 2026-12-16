package com.sakan.roommate.service;

import java.time.Clock;
import java.time.Instant;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.ForbiddenOperationException;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.domain.RoommateConversation;
import com.sakan.roommate.domain.RoommateMessage;
import com.sakan.roommate.dto.RoommateMessageResponse;
import com.sakan.roommate.dto.SendRoommateMessageRequest;
import com.sakan.roommate.repository.RoommateConversationRepository;
import com.sakan.roommate.repository.RoommateMessageRepository;
import com.sakan.roommate.repository.RoommateProfileRepository;

@Service
@Transactional(readOnly = true)
public class RoommateMessagingService {

    private final RoommateProfileRepository profiles;
    private final RoommateConversationRepository conversations;
    private final RoommateMessageRepository messages;
    private final Clock clock;

    public RoommateMessagingService(
            RoommateProfileRepository profiles,
            RoommateConversationRepository conversations,
            RoommateMessageRepository messages,
            Clock clock) {
        this.profiles = profiles;
        this.conversations = conversations;
        this.messages = messages;
        this.clock = clock;
    }

    @Transactional
    public RoommateMessageResponse send(AuthenticatedUser actor, SendRoommateMessageRequest request) {
        if (actor == null) {
            throw new ForbiddenOperationException("Authentication is required to send a roommate message");
        }
        Long recipientId = request.recipientId();
        if (actor.id().equals(recipientId)) {
            throw new IllegalArgumentException("You cannot message yourself");
        }
        if (!profiles.existsByTenantId(actor.id())) {
            throw new ForbiddenOperationException("Create a roommate profile before sending messages");
        }
        if (!profiles.existsByTenantId(recipientId)) {
            throw new ResourceNotFoundException("Recipient roommate profile not found");
        }

        long lowId = Math.min(actor.id(), recipientId);
        long highId = Math.max(actor.id(), recipientId);
        Instant now = Instant.now(clock);
        RoommateConversation conversation = conversations.findByParticipantLowIdAndParticipantHighId(lowId, highId)
                .orElseGet(() -> conversations.save(RoommateConversation.create(actor.id(), recipientId, now)));
        RoommateMessage message = messages.save(RoommateMessage.create(conversation, actor.id(), request.body(), now));
        conversation.recordMessage(now);
        return toResponse(message);
    }

    private RoommateMessageResponse toResponse(RoommateMessage message) {
        return new RoommateMessageResponse(
                message.getId(), message.getConversation().getId(), message.getSenderId(),
                message.getBody(), message.getSentAt());
    }
}
