package com.sakan.roommate.service;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sakan.common.exception.ForbiddenOperationException;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.exception.RateLimitExceededException;
import com.sakan.common.response.PageResponse;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.domain.RoommateConversation;
import com.sakan.roommate.domain.RoommateMessage;
import com.sakan.roommate.dto.RoommateMessageResponse;
import com.sakan.roommate.dto.RoommateConversationResponse;
import com.sakan.roommate.dto.SendRoommateMessageRequest;
import com.sakan.roommate.repository.RoommateConversationRepository;
import com.sakan.roommate.repository.RoommateMessageRepository;
import com.sakan.roommate.repository.RoommateProfileRepository;
import com.sakan.user.repository.UserRepository;

@Service
@Transactional(readOnly = true)
public class RoommateMessagingService {

    private static final int MAX_PAGE_SIZE = 50;
    private static final int MAX_MESSAGES_PER_MINUTE = 5;

    private final RoommateProfileRepository profiles;
    private final RoommateConversationRepository conversations;
    private final RoommateMessageRepository messages;
    private final UserRepository users;
    private final Clock clock;

    public RoommateMessagingService(
            RoommateProfileRepository profiles,
            RoommateConversationRepository conversations,
            RoommateMessageRepository messages,
            UserRepository users,
            Clock clock) {
        this.profiles = profiles;
        this.conversations = conversations;
        this.messages = messages;
        this.users = users;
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

        users.findByIdForUpdate(actor.id())
                .orElseThrow(() -> new ResourceNotFoundException("Sender account not found"));
        Instant now = Instant.now(clock);
        long recentMessages = messages.countBySenderIdAndSentAtGreaterThanEqual(actor.id(), now.minusSeconds(60));
        if (recentMessages >= MAX_MESSAGES_PER_MINUTE) {
            throw new RateLimitExceededException("You can send at most five messages per minute");
        }

        long lowId = Math.min(actor.id(), recipientId);
        long highId = Math.max(actor.id(), recipientId);
        RoommateConversation conversation = conversations.findByParticipantLowIdAndParticipantHighId(lowId, highId)
                .orElseGet(() -> conversations.save(RoommateConversation.create(actor.id(), recipientId, now)));
        RoommateMessage message = messages.save(RoommateMessage.create(conversation, actor.id(), request.body(), now));
        conversation.recordMessage(now);
        return toResponse(message);
    }

    public PageResponse<RoommateConversationResponse> listConversations(AuthenticatedUser actor, int page, int size) {
        Pageable pageable = pageable(page, size);
        Page<RoommateConversationResponse> result = conversations.findForParticipant(actor.id(), pageable)
                .map(conversation -> {
                    RoommateMessage lastMessage = messages.findTopByConversation_IdOrderByIdDesc(conversation.getId())
                            .orElseThrow(() -> new IllegalStateException("Conversation has no messages"));
                    Long lastReadId = conversation.lastReadMessageId(actor.id());
                    long unread = lastReadId == null
                            ? messages.countByConversation_IdAndSenderIdNot(conversation.getId(), actor.id())
                            : messages.countByConversation_IdAndSenderIdNotAndIdGreaterThan(
                                    conversation.getId(), actor.id(), lastReadId);
                    return new RoommateConversationResponse(
                            conversation.getId(), conversation.otherParticipant(actor.id()), toResponse(lastMessage),
                            unread, conversation.getLastMessageAt());
                });
        return PageResponse.from(result);
    }

    public PageResponse<RoommateMessageResponse> listMessages(
            AuthenticatedUser actor, Long conversationId, int page, int size) {
        RoommateConversation conversation = requireParticipant(actor, conversationId);
        Page<RoommateMessageResponse> result = messages
                .findByConversation_IdOrderBySentAtDescIdDesc(conversation.getId(), pageable(page, size))
                .map(this::toResponse);
        return PageResponse.from(result);
    }

    @Transactional
    public void markRead(AuthenticatedUser actor, Long conversationId) {
        RoommateConversation conversation = requireParticipant(actor, conversationId);
        Long latestMessageId = messages.findTopByConversation_IdOrderByIdDesc(conversationId)
                .map(RoommateMessage::getId)
                .orElse(null);
        conversation.markRead(actor.id(), latestMessageId);
    }

    private RoommateConversation requireParticipant(AuthenticatedUser actor, Long conversationId) {
        RoommateConversation conversation = conversations.findById(conversationId)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation " + conversationId + " not found"));
        if (!conversation.includes(actor.id())) {
            throw new ForbiddenOperationException("You cannot access this conversation");
        }
        return conversation;
    }

    private Pageable pageable(int page, int size) {
        return PageRequest.of(Math.max(0, page), Math.clamp(size, 1, MAX_PAGE_SIZE));
    }

    private RoommateMessageResponse toResponse(RoommateMessage message) {
        return new RoommateMessageResponse(
                message.getId(), message.getConversation().getId(), message.getSenderId(),
                message.getBody(), message.getSentAt());
    }
}
