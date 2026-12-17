package com.sakan.review.web;

import java.math.BigDecimal;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sakan.common.response.PageResponse;
import com.sakan.review.dto.AgentDirectoryItemResponse;
import com.sakan.review.dto.AgentProfileResponse;
import com.sakan.review.service.AgentDirectoryService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/api/agents")
@Tag(name = "Agents", description = "Public agent directory and agent profiles")
public class AgentDirectoryController {

    private final AgentDirectoryService agentDirectoryService;

    public AgentDirectoryController(AgentDirectoryService agentDirectoryService) {
        this.agentDirectoryService = agentDirectoryService;
    }

    @GetMapping
    @Operation(summary = "Browse agents directory", description = "Returns enabled agents sorted by average rating descending by default, with optional minimum rating filter and pagination.")
    @ApiResponse(responseCode = "200", description = "Agents directory page returned")
    @ApiResponse(responseCode = "400", description = "Invalid filter, sort, or pagination parameters")
    public ResponseEntity<PageResponse<AgentDirectoryItemResponse>> listAgents(
            @Parameter(description = "Optional minimum average rating between 0 and 5")
            @RequestParam(name = "minRating", required = false) BigDecimal minRating,
            @Parameter(description = "Sort order (rating,desc; rating,asc; reviews,desc)")
            @RequestParam(name = "sort", defaultValue = "rating,desc") String sort,
            @Parameter(description = "Page number (0-indexed)")
            @RequestParam(name = "page", defaultValue = "0") int page,
            @Parameter(description = "Page size (1 to 50)")
            @RequestParam(name = "size", defaultValue = "12") int size) {
        return ResponseEntity.ok(agentDirectoryService.listAgents(minRating, sort, page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an agent public profile", description = "Returns public agent details, average rating, review count, and paginated review history.")
    @ApiResponse(responseCode = "200", description = "Agent profile returned")
    @ApiResponse(responseCode = "400", description = "Invalid pagination parameters")
    @ApiResponse(responseCode = "404", description = "Agent not found or disabled")
    public ResponseEntity<AgentProfileResponse> getProfile(
            @Parameter(description = "Agent user ID")
            @PathVariable("id") Long id,
            @Parameter(description = "Page number (0-indexed)")
            @RequestParam(name = "page", defaultValue = "0") int page,
            @Parameter(description = "Page size (1 to 50)")
            @RequestParam(name = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(agentDirectoryService.getAgentProfile(id, page, size));
    }
}
