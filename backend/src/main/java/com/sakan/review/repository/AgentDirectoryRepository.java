package com.sakan.review.repository;

import java.util.Optional;

import com.sakan.review.dto.AgentDirectoryItemResponse;

public interface AgentDirectoryRepository {

    Optional<AgentDirectoryItemResponse> findAgentById(Long agentId);
}
