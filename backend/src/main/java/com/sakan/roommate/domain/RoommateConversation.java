package com.sakan.roommate.domain;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

/** A direct conversation between two tenants. Participant ids are stored in sorted order. */
@Entity
@Table(name = "roommate_conversation")
public class RoommateConversation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "participant_low_id", nullable = false, updatable = false)
    private Long participantLowId;

    @Column(name = "participant_high_id", nullable = false, updatable = false)
    private Long participantHighId;

    @Column(name = "last_message_at")
    private Instant lastMessageAt;

    @Column(name = "last_read_low_message_id")
    private Long lastReadLowMessageId;

    @Column(name = "last_read_high_message_id")
    private Long lastReadHighMessageId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected RoommateConversation() {
    }

    public static RoommateConversation create(Long firstUserId, Long secondUserId, Instant now) {
        if (firstUserId == null || secondUserId == null || firstUserId.equals(secondUserId)) {
            throw new IllegalArgumentException("Conversation requires two different users");
        }
        if (now == null) {
            throw new IllegalArgumentException("now must not be null");
        }
        RoommateConversation conversation = new RoommateConversation();
        conversation.participantLowId = Math.min(firstUserId, secondUserId);
        conversation.participantHighId = Math.max(firstUserId, secondUserId);
        conversation.createdAt = now;
        conversation.updatedAt = now;
        return conversation;
    }

    public boolean includes(Long userId) {
        return userId != null && (participantLowId.equals(userId) || participantHighId.equals(userId));
    }

    public Long otherParticipant(Long userId) {
        if (!includes(userId)) {
            throw new IllegalArgumentException("User is not a conversation participant");
        }
        return participantLowId.equals(userId) ? participantHighId : participantLowId;
    }

    public void recordMessage(Instant sentAt) {
        if (sentAt == null) {
            throw new IllegalArgumentException("sentAt must not be null");
        }
        lastMessageAt = sentAt;
        updatedAt = sentAt;
    }

    public Long lastReadMessageId(Long userId) {
        if (participantLowId.equals(userId)) return lastReadLowMessageId;
        if (participantHighId.equals(userId)) return lastReadHighMessageId;
        throw new IllegalArgumentException("User is not a conversation participant");
    }

    public void markRead(Long userId, Long messageId) {
        if (!includes(userId)) {
            throw new IllegalArgumentException("User is not a conversation participant");
        }
        if (participantLowId.equals(userId)) lastReadLowMessageId = messageId;
        else lastReadHighMessageId = messageId;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        if (updatedAt == null) updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getParticipantLowId() { return participantLowId; }
    public Long getParticipantHighId() { return participantHighId; }
    public Instant getLastMessageAt() { return lastMessageAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
