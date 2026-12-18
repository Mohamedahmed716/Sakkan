# API, Compatibility Scoring Formula & Security Reference

Technical reference for the Milestone 3 Roommate Profile endpoints, dual-layer Spring Security enforcement, locked `0–100` compatibility scoring algorithm, and Angular route/navbar RBAC.

---

## 1. REST Endpoint Reference

All endpoints require a valid HS256 Bearer JWT (`Authorization: Bearer <token>`). Authorization is enforced at **both** [`SecurityConfig.java`](../../../backend/src/main/java/com/sakan/common/security/SecurityConfig.java) (`authorizeHttpRequests`, evaluated before `@Valid` so non-tenant roles receive `403` rather than `400`) and class-level `@PreAuthorize("hasRole('BUYER_TENANT')")` on [`RoommateProfileController.java`](../../../backend/src/main/java/com/sakan/roommate/web/RoommateProfileController.java) (verified reflectively by `NoAccidentalPermitAllIT`). All errors conform to RFC 7807 (`application/problem+json`, `ProblemDetail`).

| Method & Path | Allowed Roles | Headers & Request Body | Success | Error Statuses (`ProblemDetail`) |
|---|---|---|---|---|
| `POST /api/roommates/profile` | `BUYER_TENANT` | Optional `Accept-Language` (`en` \| `ar`). Body: `UpsertRoommateProfileRequest` (`cityId >= 1`, `budgetMin >= 0.01`, `budgetMax >= budgetMin`, `budgetCurrency` `EGP`\|`USD`, `moveInDate >= today`, optional `lifestyleTags`, optional `bio <= 500`) | `201 Created` (`RoommateProfileResponse` + `Location: /api/roommates/profile/me`) | `400` validation failure, non-`CITY` / unknown `cityId`, past `moveInDate`, inverted budget, null or contradictory tags; `401` unauthenticated; `403` non-`BUYER_TENANT`; `409` tenant already has a profile (including concurrent `DataIntegrityViolationException`) |
| `GET /api/roommates/profile/me` | `BUYER_TENANT` | Optional `Accept-Language` (`en` \| `ar`) for localized `cityName` | `200 OK` (`RoommateProfileResponse` including `governorateId` & localized `cityName`) | `401` unauthenticated; `403` non-`BUYER_TENANT`; `404` caller has not created a roommate profile yet |
| `PUT /api/roommates/profile/me` | `BUYER_TENANT` | Optional `Accept-Language` (`en` \| `ar`). Body: `UpsertRoommateProfileRequest` | `200 OK` (`RoommateProfileResponse`; preserves `active` and `createdAt`, updates `updatedAt`) | `400` validation failure, invalid `cityId`, past `moveInDate`, inverted budget, or contradictory tags; `401` unauthenticated; `403` non-`BUYER_TENANT`; `404` caller has not created a roommate profile yet |
| `POST /api/roommates/messages` | `BUYER_TENANT` | Body: `SendRoommateMessageRequest` (`recipientId > 0`, non-blank `body <= 2000`) | `201 Created` (`RoommateMessageResponse`) | `400` invalid body or self-messaging; `401` unauthenticated; `403` caller lacks roommate profile or non-`BUYER_TENANT`; `404` recipient roommate profile not found; `429` >5 messages/min rate limit |
| `GET /api/roommates/conversations` | `BUYER_TENANT` | Query: `page` (default `0`), `size` (default `20`, clamped `1..50`) | `200 OK` (`PageResponse<RoommateConversationResponse>` with `unreadCount` & `lastMessage`) | `401` unauthenticated; `403` non-`BUYER_TENANT` |
| `GET /api/roommates/conversations/{conversationId}/messages` | `BUYER_TENANT` | Query: `page` (default `0`), `size` (default `50`, clamped `1..50`) | `200 OK` (`PageResponse<RoommateMessageResponse>`, newest first) | `401` unauthenticated; `403` non-participant or non-`BUYER_TENANT`; `404` conversation not found |
| `PATCH /api/roommates/conversations/{conversationId}/read` | `BUYER_TENANT` | Path variable `conversationId` | `204 No Content` | `401` unauthenticated; `403` non-participant or non-`BUYER_TENANT`; `404` conversation not found |

### Supporting Public Location Endpoints (Reused by Form 17)
- `GET /api/locations/governorates` (`Accept-Language`) — root governorates (`LocationType.GOVERNORATE`).
- `GET /api/locations/cities?parentId={governorateId}` (`Accept-Language`) — child cities (`LocationType.CITY`).

---

## 2. Mutually Exclusive Lifestyle Tags (`LifestyleTag`)

Defined in [`LifestyleTag.java`](../../../backend/src/main/java/com/sakan/roommate/domain/LifestyleTag.java) (and mirrored in [`roommate.model.ts`](../../../frontend/src/app/features/roommates/models/roommate.model.ts)) with 12 allowed values:
`NON_SMOKER`, `SMOKER`, `PET_FRIENDLY`, `NO_PETS`, `EARLY_BIRD`, `NIGHT_OWL`, `QUIET`, `SOCIAL`, `TIDY`, `GUESTS_OK`, `STUDIOUS`, `WORK_FROM_HOME`.

A single profile cannot combine both tags of any mutually exclusive pair (enforced by `LifestyleTag.validateNoContradictions(...)` → `400 Bad Request` on backend and automatic chip swap with localized notice on frontend):

| Pair | Conflict Severity Between Two Profiles |
|---|---|
| `SMOKER` ↔ `NON_SMOKER` | **Severe** (`-20` off total score) |
| `PET_FRIENDLY` ↔ `NO_PETS` | **Severe** (`-20` off total score) |
| `EARLY_BIRD` ↔ `NIGHT_OWL` | **Mild** (`-3` off `lifestyleScore`, floored at `0`) |
| `QUIET` ↔ `SOCIAL` | **Mild** (`-3` off `lifestyleScore`, floored at `0`) |

---

## 3. Compatibility Scoring Formula (`RoommateCompatibilityScorer`)

Implemented in [`RoommateCompatibilityScorer.java`](../../../backend/src/main/java/com/sakan/roommate/service/RoommateCompatibilityScorer.java) returning [`CompatibilityScoreResult`](../../../backend/src/main/java/com/sakan/roommate/dto/CompatibilityScoreResult.java). Scoring is deterministic, symmetric (`score(A, B).equals(score(B, A))`), and always clamped to `[0, 100]`.

| Component | Max Weight | Exact Deterministic Rule |
|---|---|---|
| **City** (`cityScore`) | **35** | `first.cityId.equals(second.cityId)` → `35`; else `0` (triggers different-city tier cap below) |
| **Budget** (`budgetScore`) | **30** | Convert both `[budgetMin, budgetMax]` to `EGP` (`1 USD = 50 EGP`).<br>• **Overlap/touching (`max(aMin, bMin) <= min(aMax, bMax)`):** exact range match (including identical single-point budgets) → `30`; otherwise `round(20 + 10 * IoU)` where `IoU = overlapLen / unionLen` (`20..30`).<br>• **Zero overlap (`gap > 0`):** compare `gap` to `avgMid = (aMin + aMax + bMin + bMax) / 4` using exact `BigDecimal` multiplication (`4 * gap <= threshold * midSum`): `<= 10%` → `14`, `<= 25%` → `9`, `<= 50%` → `4`, `> 50%` → `0`. |
| **Move-in Date** (`moveInScore`) | **20** | `days = |ChronoUnit.DAYS.between(first.moveInDate, second.moveInDate)|`: `<= 7` → `20`, `<= 30` → `15`, `<= 60` → `9`, `< 90` → `4`, `>= 90` → `0`. |
| **Lifestyle Tags** (`lifestyleScore`) | **15** | `base = 15` if both tag sets are empty; else `round(15 * |A ∩ B| / |A ∪ B|)`. Deduct `-3` per mild conflict (`EARLY_BIRD`/`NIGHT_OWL`, `QUIET`/`SOCIAL`), floored at `0`. |
| **Severe Conflict Penalty** (`conflictPenalty`) | `-40` max | `+20` per severe conflict (`SMOKER`/`NON_SMOKER`, `PET_FRIENDLY`/`NO_PETS`); subtracted from total score. |

### Total Score & Different-City Tier Cap
- **Same city (`differentCityCapApplied = false`):**
  `totalScore = clamp(0, 100, cityScore + budgetScore + moveInScore + lifestyleScore - conflictPenalty)`
- **Different city (`differentCityCapApplied = true`):**
  `rawOther = max(0, budgetScore + moveInScore + lifestyleScore - conflictPenalty)`
  `totalScore = clamp(0, 100, round(rawOther * 30.0 / 65.0))` (capped proportionally into `[0, 30]`, guaranteeing different-city profiles remain in the lowest tier).

---

## 4. Frontend Route & Navbar RBAC

Configured in [`app.routes.ts`](../../../frontend/src/app/app.routes.ts) and [`navbar.component.ts`](../../../frontend/src/app/shared/components/navbar/navbar.component.ts) using `canMatch` `roleGuard` exclusively (zero `canActivate` or `data.roles`):

| Entry Point | Guard / Visibility Condition | Behavior |
|---|---|---|
| `/roommates` | `canMatch: [roleGuard('BUYER_TENANT')]` | Redirects `''` → `'profile'`; anonymous callers redirect to `/auth/sign-in?returnUrl=%2Froommates%2Fprofile`; `OWNER`, `AGENT`, `MAINTENANCE_STAFF`, `ADMIN` redirect to `/error?code=403` |
| `/roommates/profile` | Inherited from `/roommates` | Lazy-loads `RoommateProfilePageComponent` (`GET /me`: `404` → Form 17 Create mode, `200` → My Profile View mode with Edit toggle, `500` → retryable error state) |
| `/roommates/suggestions` | Inherited from `/roommates` | Lazy-loads `SuggestedMatchesComponent` with scope/score filters, score breakdown, and Message CTA linking to `/roommates/conversations/new?recipientId=...` |
| `/roommates/inbox` | Inherited from `/roommates` | Lazy-loads `RoommateInboxComponent` showing paginated conversations, last message preview, and per-conversation unread count badges |
| `/roommates/conversations/new` & `/roommates/conversations/:conversationId` | Inherited from `/roommates` | Lazy-loads `RoommateConversationComponent` to compose a new thread or view/reply to an existing thread (auto-marking read via `PATCH .../read`) |
| Navbar links (`nav-roommates`, `nav-roommate-suggestions`, `nav-roommate-inbox` + `nav-roommate-unread-badge`) | `tokenStorage.isAuthenticated() && tokenStorage.hasRole('BUYER_TENANT')` | Visible only to authenticated `BUYER_TENANT` users; `nav-roommate-unread-badge` reflects `RoommateMessagingService.unreadCount()` (`99+` cap) |
