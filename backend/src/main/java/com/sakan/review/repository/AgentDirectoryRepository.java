package com.sakan.review.repository;

import java.math.BigDecimal;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.sakan.review.dto.AgentDirectoryItemResponse;
import com.sakan.review.dto.AgentDirectorySort;

public interface AgentDirectoryRepository {

    Optional<AgentDirectoryItemResponse> findAgentById(Long agentId);

    Page<AgentDirectoryItemResponse> findAgents(BigDecimal minRating, AgentDirectorySort sort, Pageable pageable);
}
