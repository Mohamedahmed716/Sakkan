package com.sakan.roommate.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.sakan.common.exception.ForbiddenOperationException;
import com.sakan.common.exception.RateLimitExceededException;
import com.sakan.common.exception.ResourceNotFoundException;
import com.sakan.common.security.AuthenticatedUser;
import com.sakan.roommate.domain.RoommateConversation;
import com.sakan.roommate.domain.RoommateMessage;
import com.sakan.roommate.dto.SendRoommateMessageRequest;
import com.sakan.roommate.repository.RoommateConversationRepository;
import com.sakan.roommate.repository.RoommateMessageRepository;
import com.sakan.roommate.repository.RoommateProfileRepository;
import com.sakan.user.domain.User;
import com.sakan.user.repository.UserRepository;
import com.sakan.support.tags.UnitTest;

@UnitTest
class RoommateMessagingServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-16T12:00:00Z");
    private static final AuthenticatedUser SENDER =
            new AuthenticatedUser(10L, Set.of(AuthenticatedUser.BUYER_TENANT));

    private RoommateProfileRepository profiles;
    private RoommateConversationRepository conversations;
    private RoommateMessageRepository messages;
    private UserRepository users;
    private RoommateMessagingService service;
    private RoommateConversation conversation;

    @BeforeEach
    void setUp() {
        profiles = mock(RoommateProfileRepository.class);
        conversations = mock(RoommateConversationRepository.class);
        messages = mock(RoommateMessageRepository.class);
        users = mock(UserRepository.class);
        service = new RoommateMessagingService(
                profiles, conversations, messages, users, Clock.fixed(NOW, ZoneOffset.UTC));
        conversation = mock(RoommateConversation.class);
        when(conversation.getId()).thenReturn(44L);
        when(conversation.includes(10L)).thenReturn(true);
        when(conversations.findByParticipantLowIdAndParticipantHighId(10L, 20L))
                .thenReturn(Optional.of(conversation));
        when(profiles.existsByTenantId(10L)).thenReturn(true);
        when(profiles.existsByTenantId(20L)).thenReturn(true);
        when(users.findByIdForUpdate(10L)).thenReturn(Optional.of(User.builder().id(10L).build()));
        when(messages.save(any(RoommateMessage.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(messages.countBySenderIdAndSentAtGreaterThanEqual(10L, NOW.minusSeconds(60))).thenReturn(0L);
    }

    @Test
    void sendCreatesMessageInExistingConversation() {
        var response = service.send(SENDER, new SendRoommateMessageRequest(20L, "  Hello  "));

        assertThat(response.conversationId()).isEqualTo(44L);
        assertThat(response.senderId()).isEqualTo(10L);
        assertThat(response.body()).isEqualTo("Hello");
        assertThat(response.sentAt()).isEqualTo(NOW);
        verify(conversation).recordMessage(NOW);
    }

    @Test
    void sendRejectsSenderWithoutRoommateProfile() {
        when(profiles.existsByTenantId(10L)).thenReturn(false);

        assertThatThrownBy(() -> service.send(SENDER, new SendRoommateMessageRequest(20L, "Hello")))
                .isInstanceOf(ForbiddenOperationException.class)
                .hasMessageContaining("roommate profile");
        verify(users, never()).findByIdForUpdate(any());
        verify(messages, never()).save(any());
    }

    @Test
    void sendRejectsSelfMessaging() {
        assertThatThrownBy(() -> service.send(SENDER, new SendRoommateMessageRequest(10L, "Hello")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("yourself");
        verify(profiles, never()).existsByTenantId(any());
    }

    @Test
    void sendRejectsRecipientWithoutRoommateProfile() {
        when(profiles.existsByTenantId(20L)).thenReturn(false);

        assertThatThrownBy(() -> service.send(SENDER, new SendRoommateMessageRequest(20L, "Hello")))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Recipient roommate profile");
        verify(users, never()).findByIdForUpdate(any());
    }

    @Test
    void sixthMessageInRollingMinuteIsRejected() {
        when(messages.countBySenderIdAndSentAtGreaterThanEqual(10L, NOW.minusSeconds(60)))
                .thenReturn(0L, 1L, 2L, 3L, 4L, 5L);

        for (int i = 0; i < 5; i++) {
            service.send(SENDER, new SendRoommateMessageRequest(20L, "Message " + i));
        }
        assertThatThrownBy(() -> service.send(SENDER, new SendRoommateMessageRequest(20L, "Sixth")))
                .isInstanceOf(RateLimitExceededException.class)
                .hasMessageContaining("five messages per minute");
        verify(messages, org.mockito.Mockito.times(5)).save(any(RoommateMessage.class));
    }

    @Test
    void listMessagesRejectsNonParticipantWithForbidden() {
        when(conversations.findById(44L)).thenReturn(Optional.of(conversation));
        when(conversation.includes(99L)).thenReturn(false);
        AuthenticatedUser outsider = new AuthenticatedUser(99L, Set.of(AuthenticatedUser.BUYER_TENANT));

        assertThatThrownBy(() -> service.listMessages(outsider, 44L, 0, 20))
                .isInstanceOf(ForbiddenOperationException.class);
        verify(messages, never()).findByConversation_IdOrderBySentAtDescIdDesc(any(), any());
    }
}
