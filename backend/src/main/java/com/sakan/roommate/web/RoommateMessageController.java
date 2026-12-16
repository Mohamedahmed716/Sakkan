package com.sakan.roommate.web;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.sakan.common.security.CurrentUserProvider;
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
}
