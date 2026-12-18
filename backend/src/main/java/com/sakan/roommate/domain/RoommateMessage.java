package com.sakan.roommate.domain;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "roommate_message")
public class RoommateMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_id", nullable = false, updatable = false)
    private RoommateConversation conversation;

    @Column(name = "sender_id", nullable = false, updatable = false)
    private Long senderId;

    @Column(name = "body", nullable = false, length = 2000)
    private String body;

    @Column(name = "sent_at", nullable = false, updatable = false)
    private Instant sentAt;

    protected RoommateMessage() {
    }

    public static RoommateMessage create(RoommateConversation conversation, Long senderId, String body, Instant sentAt) {
        if (conversation == null || senderId == null || !conversation.includes(senderId)) {
            throw new IllegalArgumentException("Sender must be a conversation participant");
        }
        if (body == null || body.isBlank() || body.length() > 2000) {
            throw new IllegalArgumentException("Message body must contain 1 to 2000 characters");
        }
        if (sentAt == null) {
            throw new IllegalArgumentException("sentAt must not be null");
        }
        RoommateMessage message = new RoommateMessage();
        message.conversation = conversation;
        message.senderId = senderId;
        message.body = body.trim();
        message.sentAt = sentAt;
        return message;
    }

    @PrePersist
    void onCreate() {
        if (sentAt == null) sentAt = Instant.now();
    }

    public Long getId() { return id; }
    public RoommateConversation getConversation() { return conversation; }
    public Long getSenderId() { return senderId; }
    public String getBody() { return body; }
    public Instant getSentAt() { return sentAt; }
}
