# Milestone 3 — Roommate Matching Module (`com.sakan.roommate`)

End-to-end documentation for Member 3's Milestone 3 Roommate Matching deliverables (`SCRUM-302` / `SKN-69`, `SCRUM-307`, `SCRUM-308` / `SKN-70`, `SCRUM-313`, and `SCRUM-314`). The module allows authenticated tenants (`BUYER_TENANT`) to create, view, and update a structured roommate profile (`city`, monthly budget range in `EGP`/`USD`, move-in date, lifestyle tags, and bio), enforces mutually exclusive lifestyle tags, and provides a deterministic, conflict-aware `0–100` compatibility scoring engine ready for downstream match ranking and contact flows.

---

## 1. Story-to-Requirement Traceability

| Jira Story / Subtask | Feature / Epic | Requirements | Delivered Scope | Primary Artifacts |
|---|---|---|---|---|
| `SCRUM-302` | `SKN-69` | `FR-41`, `FR-42` | `V70` roommate schema (`roommate_profile`, `roommate_profile_tag`), `LifestyleTag` enum + 4 mutually exclusive pairs, `RoommateProfile` entity, `RoommateProfileRepository`, conflict-aware `0–100` `RoommateCompatibilityScorer`, tenant-only CRUD API (`POST /api/roommates/profile`, `GET`/`PUT /api/roommates/profile/me`), `LocationService.findCityById`, `RoommateProfileConflictException` (`409`), and unit/integration tests | [`RoommateProfileController.java`](../../../backend/src/main/java/com/sakan/roommate/web/RoommateProfileController.java), [`RoommateCompatibilityScorer.java`](../../../backend/src/main/java/com/sakan/roommate/service/RoommateCompatibilityScorer.java), [`V70__create_roommate_profile_table.sql`](../../../backend/src/main/resources/db/migration/V70__create_roommate_profile_table.sql) |
| `SCRUM-307` | `SKN-69` | `NFR-14` | OpenAPI 3.0.1 contract sync for `/api/roommates/profile*` + schemas and `V70` Flyway documentation | [`docs/openapi.json`](../../openapi.json), [`flyway-migrations.md`](./flyway-migrations.md) |
| `SCRUM-308` | `SKN-70` | `FR-41`, `FR-12`, `NFR-06` | Angular Form 17 (`RoommateProfileFormComponent`) with cascading Governorate → City dropdowns and contradictory tag auto-swap, My Profile view/edit page (`RoommateProfilePageComponent`), `/roommates/profile` `BUYER_TENANT` `canMatch` route, Navbar link, `77`-key EN/AR `ROOMMATES` + `NAV.ROOMMATES` translations, and Vitest suites | [`frontend/src/app/features/roommates/`](../../../frontend/src/app/features/roommates), [`app.routes.ts`](../../../frontend/src/app/app.routes.ts), [`navbar.component.ts`](../../../frontend/src/app/shared/components/navbar/navbar.component.ts) |
| `SCRUM-314` | `SKN-70` | `FR-41`, `FR-12`, `NFR-06` | Self-contained Playwright E2E journey covering tenant registration, validation, cascading locations, tag auto-swap, create + reload persistence, edit/cancel, and Arabic RTL rendering | [`roommate-profile-flow.spec.ts`](../../../frontend/e2e/roommate-profile-flow.spec.ts) |
| `SCRUM-313` | `SKN-70` | `NFR-14` | Milestone 3 Roommate module technical guides, test inventory, and report-ready use cases & flows | `./README.md`, `./api-and-security.md`, `./testing-and-i18n.md`, `./use-cases-and-flows.md` |
| `SCRUM-349`..`SCRUM-354` | `SKN-75` | `FR-44` | `V72`/`V73` messaging schema (`roommate_conversation`, `roommate_message`, read cursors), `RoommateMessagingService` (pessimistic sender lock + 5 msg/min rate limit `429`), `RoommateMessageController`, OpenAPI sync, and unit/IT tests | [`RoommateMessageController.java`](../../../backend/src/main/java/com/sakan/roommate/web/RoommateMessageController.java), [`V72__create_roommate_messaging.sql`](../../../backend/src/main/resources/db/migration/V72__create_roommate_messaging.sql) |
| `SCRUM-356`..`SCRUM-362` | `SKN-76` | `FR-44`, `FR-12`, `NFR-06` | Angular Inbox (`RoommateInboxComponent`) with unread badges, Conversation thread + send box (`RoommateConversationComponent`), Navbar reactive unread badge (`nav-roommate-unread-badge`), Suggested Matches message action, EN/AR translations, Vitest + Playwright E2E, and use-case/flow docs | [`RoommateInboxComponent`](../../../frontend/src/app/features/roommates/roommate-inbox/roommate-inbox.component.ts), [`RoommateConversationComponent`](../../../frontend/src/app/features/roommates/roommate-conversation/roommate-conversation.component.ts), [`roommate-messaging-flow.spec.ts`](../../../frontend/e2e/roommate-messaging-flow.spec.ts) |

---

## 2. Architecture, Isolation & Handoff Contracts

`com.sakan.roommate` owns only `RoommateProfileRepository` and never imports another module's repository (enforced by [`ArchitectureRulesTest`](../../../backend/src/test/java/com/sakan/architecture/ArchitectureRulesTest.java)):

| Boundary | Roommate Port / Component | Adapter / Collaborator | Purpose |
|---|---|---|---|
| City Validation & Localization | [`RoommateLocationLookup`](../../../backend/src/main/java/com/sakan/roommate/service/RoommateLocationLookup.java) | [`LocationServiceRoommateLocationLookup`](../../../backend/src/main/java/com/sakan/roommate/service/LocationServiceRoommateLocationLookup.java) → `LocationService.findCityById(cityId, acceptLanguage)` | Verifies `cityId` references a `CITY` node and returns `{ cityId, governorateId, cityName }` localized via `Accept-Language` |
| Duplicate Profile Conflict | [`RoommateProfileConflictException`](../../../backend/src/main/java/com/sakan/common/exception/RoommateProfileConflictException.java) | [`GlobalExceptionHandler`](../../../backend/src/main/java/com/sakan/common/exception/GlobalExceptionHandler.java) | Lives in `com.sakan.common.exception` so `common` never depends on `roommate`; maps `409 Conflict` ProblemDetail |

### Downstream Interface Handoff (M5 & M6)
- **For M5 (`SKN-73` / `SKN-74` — Suggested Roommate Matches, FR-43 / Listing 18):**
  - Query active candidate profiles excluding the caller via `RoommateProfileRepository.findByActiveTrueAndTenantIdNot(Long tenantId)` (backed by `idx_roommate_profile_active_city` and `idx_roommate_profile_active_budget`).
  - Score each candidate pair with `RoommateCompatibilityScorer.score(RoommateProfile, RoommateProfile)` returning `CompatibilityScoreResult(totalScore, cityScore, budgetScore, moveInScore, lifestyleScore, conflictPenalty, differentCityCapApplied)`.
- **For M6 (`SKN-75` / `SKN-76` — Contact Matched Roommates, FR-44):**
  - Verify whether a tenant has an existing roommate profile via `RoommateProfileService.hasProfile(Long tenantId)`.
  - Flyway band `V71`–`V79` is reserved as unused headroom immediately following `V70` for roommate contact/messaging tables.

---

## 3. Documentation & Artifact Index

### Module Guides & OpenAPI Contract
- [Flyway Schema & Migration Notes](./flyway-migrations.md) — `V70` `roommate_profile` and `roommate_profile_tag` tables, constraints, indexes, `V70`–`V79` band, and `BaselineMigrationIT` compatibility.
- [REST API, Scoring Formula & Security Reference](./api-and-security.md) — 3 tenant-only endpoints, dual-layer RBAC, locked `0–100` scoring breakdown, mutually exclusive tag pairs, and Angular `/roommates/profile` guard rules.
- [Testing Inventory, Localization & Verification](./testing-and-i18n.md) — Backend JUnit/Testcontainers suites, frontend Vitest & Playwright specs, 77-key EN/AR parity, logical RTL compliance, and reproducible CLI commands.
- [Use Cases & Flows of Events](./use-cases-and-flows.md) — Milestone 3 report-ready user stories, formal use cases (`UC-SKN-69`, `UC-SKN-70`), and main/alternate/exception flows.
- [Published OpenAPI 3.0.1 Specification (`docs/openapi.json`)](../../openapi.json) — Canonical API contract covering `/api/roommates/profile`, `/api/roommates/profile/me`, `LifestyleTag`, `UpsertRoommateProfileRequest`, and `RoommateProfileResponse`.

### Design & Flow Diagrams (`./diagrams/`)
- **SKN-69 (`SCRUM-302`) — Roommate Profile & Compatibility Score:** [Use Case](./diagrams/SCRUM-302%20use%20case.png) | [Interaction](./diagrams/SCRUM-302%20interaction.png)
- **SKN-70 (`SCRUM-308`) — Angular Roommate Profile Form & My Profile View:** [Use Case](./diagrams/SCRUM-308%20use%20case.png) | [Interaction](./diagrams/SCRUM-308%20interaction.png)
