package com.sakan.roommate.web;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sakan.common.security.CurrentUserProvider;
import com.sakan.common.response.PageResponse;
import com.sakan.roommate.dto.RoommateConversationResponse;
import com.sakan.roommate.dto.RoommateMessageResponse;
import com.sakan.roommate.dto.SendRoommateMessageRequest;
import com.sakan.roommate.service.RoommateMessagingService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@Tag(name = "Roommate Messaging", description = "Direct messaging between tenants with roommate profiles")
@RestController
@RequestMapping("/api/roommates")
@PreAuthorize("hasRole('BUYER_TENANT')")
public class RoommateMessageController {

    private final RoommateMessagingService messagingService;
    private final CurrentUserProvider currentUserProvider;

    public RoommateMessageController(
            RoommateMessagingService messagingService,
            CurrentUserProvider currentUserProvider) {
        this.messagingService = messagingService;
        this.currentUserProvider = currentUserProvider;
    }

    @Operation(summary = "Send a roommate message", description = "Creates a direct conversation when needed and sends a message.")
    @PostMapping("/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public RoommateMessageResponse send(@Valid @RequestBody SendRoommateMessageRequest request) {
        return messagingService.send(currentUserProvider.require(), request);
    }

    @Operation(summary = "List my roommate conversations")
    @GetMapping("/conversations")
    public PageResponse<RoommateConversationResponse> listConversations(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return messagingService.listConversations(currentUserProvider.require(), page, size);
    }

    @Operation(summary = "List messages in a conversation", description = "Only conversation participants may read its messages.")
    @GetMapping("/conversations/{conversationId}/messages")
    public PageResponse<RoommateMessageResponse> listMessages(
            @PathVariable Long conversationId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return messagingService.listMessages(currentUserProvider.require(), conversationId, page, size);
    }

    @Operation(summary = "Mark a roommate conversation read")
    @PatchMapping("/conversations/{conversationId}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable Long conversationId) {
        messagingService.markRead(currentUserProvider.require(), conversationId);
    }
}
