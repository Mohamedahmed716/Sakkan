package com.sakan.review.web;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.sakan.common.security.AuthenticatedUser;
import com.sakan.common.security.CurrentUserProvider;
import com.sakan.review.dto.CreateReviewRequest;
import com.sakan.review.dto.ReviewResponse;
import com.sakan.review.service.ReviewService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/reviews")
@Tag(name = "Reviews", description = "Submit immutable feedback for eligible agents")
public class ReviewController {

    private final ReviewService reviewService;
    private final CurrentUserProvider currentUserProvider;

    public ReviewController(ReviewService reviewService, CurrentUserProvider currentUserProvider) {
        this.reviewService = reviewService;
        this.currentUserProvider = currentUserProvider;
    }

    @PostMapping
    @PreAuthorize("hasRole('BUYER_TENANT')")
    @Operation(summary = "Submit an agent review", description = "Submit one 1–5 rating for a completed viewing or completed contract. Exactly one source ID is required.")
    @ApiResponse(responseCode = "201", description = "Review created")
    @ApiResponse(responseCode = "400", description = "Invalid source, rating, or comment")
    @ApiResponse(responseCode = "403", description = "Caller is not the tenant associated with the source")
    @ApiResponse(responseCode = "404", description = "Viewing, contract, property, or agent profile not found")
    @ApiResponse(responseCode = "409", description = "Source is not complete or already has a review")
    public ResponseEntity<ReviewResponse> submit(@Valid @RequestBody CreateReviewRequest request) {
        AuthenticatedUser actor = currentUserProvider.require();
        ReviewResponse created = reviewService.submit(request, actor);
        return ResponseEntity.created(URI.create("/api/reviews/" + created.id())).body(created);
    }

    @GetMapping("/my/viewings")
    @PreAuthorize("hasRole('BUYER_TENANT')")
    @Operation(summary = "List viewing IDs already reviewed by the caller")
    @ApiResponse(responseCode = "200", description = "Viewing IDs already reviewed by the tenant")
    public ResponseEntity<List<Long>> myReviewedViewings() {
        return ResponseEntity.ok(reviewService.getMyReviewedViewingIds(currentUserProvider.require()));
    }
}
