# Milestone 3 — Agent Profile & Directory API (`SCRUM-286` / `SKN-67`)

Confluence-ready overview for Member 2's backend deliverables on **Reviews and Agent Directory** (`FR-46`, `FR-47`).

---

## 1. Story & Sub-Task Traceability

| Sub-Task | Scope | Key Artifacts |
|---|---|---|
| `3015` | Public agent profile endpoint with average rating and paginated review history | [`AgentDirectoryController.java`](../../../backend/src/main/java/com/sakan/review/web/AgentDirectoryController.java), [`AgentDirectoryService.java`](../../../backend/src/main/java/com/sakan/review/service/AgentDirectoryService.java), [`AgentProfileResponse.java`](../../../backend/src/main/java/com/sakan/review/dto/AgentProfileResponse.java) |
| `3016` | Public agents directory endpoint sorted by rating with pagination and min-rating filter | [`JdbcAgentDirectoryRepository.java`](../../../backend/src/main/java/com/sakan/review/repository/JdbcAgentDirectoryRepository.java), [`AgentDirectorySort.java`](../../../backend/src/main/java/com/sakan/review/dto/AgentDirectorySort.java), [`AgentDirectoryItemResponse.java`](../../../backend/src/main/java/com/sakan/review/dto/AgentDirectoryItemResponse.java) |
| `3017` | Database indexes and query tuning for rating sort and role join | [`V38__add_agent_profile_rating_indexes.sql`](../../../backend/src/main/resources/db/migration/V38__add_agent_profile_rating_indexes.sql) |
| `3018` | Unit, MockMvc controller, and Testcontainers integration tests | [`AgentDirectoryServiceTest.java`](../../../backend/src/test/java/com/sakan/review/service/AgentDirectoryServiceTest.java), [`AgentDirectoryControllerTest.java`](../../../backend/src/test/java/com/sakan/review/web/AgentDirectoryControllerTest.java), [`AgentDirectoryIntegrationTest.java`](../../../backend/src/test/java/com/sakan/review/web/AgentDirectoryIntegrationTest.java) |
| `3019` | `@RegressionTest` tags, OpenAPI `@Schema` annotations, Flyway & Confluence docs | `./README.md`, `./api-and-security.md`, `./flyway-migrations.md` |
| `SCRUM-292` (`3020`–`3027`) | Angular Agents Directory (`/agents`), Agent Profile (`/agents/:id`), listing detail link, EN/AR i18n & empty states, Vitest specs, Playwright E2E, and Milestone 3 use cases & flows | [`AgentsDirectoryComponent`](../../../frontend/src/app/features/agents/agents-directory/agents-directory.component.ts), [`AgentProfileComponent`](../../../frontend/src/app/features/agents/agent-profile/agent-profile.component.ts), [`agent-directory-flow.spec.ts`](../../../frontend/e2e/agent-directory-flow.spec.ts), [`use-cases-and-flows.md`](./use-cases-and-flows.md) |

---

## 2. Dependency on `SCRUM-270` (`SKN-65`)

This story builds directly on M1's `SCRUM-270` (`V37__create_reviews_and_agent_rating_summary.sql` and `ReviewService`):
- `review` stores immutable `1–5` ratings tied to completed viewings or contracts.
- `agent_profile` stores the transactional aggregate columns `avg_rating` (`NUMERIC(3, 2)`) and `review_count` (`INTEGER`).
- Whenever `ReviewService.submit(...)` persists a new review, it locks the `agent_profile` row and updates `avg_rating` and `review_count`.
- Agents with the `AGENT` role who do not yet have an `agent_profile` row (or have `avg_rating IS NULL`) default to `0.00` rating and `0` reviews in directory and profile responses.

---

## 3. Endpoints Summary

| Method & Path | Access | Purpose |
|---|---|---|
| `GET /api/agents` | Public (`permitAll`) | Paginated directory of enabled `AGENT` users with optional `minRating` (`0..5`) and `sort` (`rating,desc` default, `rating,asc`, `reviews,desc`) |
| `GET /api/agents/{id}` | Public (`permitAll`) | Public agent profile with `averageRating`, `reviewCount`, and paginated review history (`createdAt DESC, id DESC`); returns `404` for non-agent, disabled, or unknown IDs |

---

## 4. Test Coverage & Verification Notes

- **Unit & MockMvc tests:** `AgentDirectoryServiceTest` (6 tests) and `AgentDirectoryControllerTest` (4 tests), tagged `@UnitTest` and `@RegressionTest`.
- **Integration tests:** `AgentDirectoryIntegrationTest` (4 tests) extending `AbstractIntegrationTest`, tagged `@IntegrationTest` and `@RegressionTest`.
  - Covers rating descending sort, `0.00` default for unrated agents, `minRating` filtering, deterministic pagination, `404` on non-agent/disabled/unknown IDs, and live recalculation after `ReviewService.submit(...)`.
  - Requires Docker / Testcontainers (executed automatically in CI via `mvn -B verify`).
- **Architecture check:** `ArchitectureRulesTest` verifies `com.sakan.review` never imports `com.sakan.user.repository` and respects controller → service → repository layering (`UserService.findEnabledUsernamesByIds` is used for batch reviewer display names).
