# Milestone 3 — Roommate Matching Use Cases & Flows of Events

Report-ready user stories, formal use case specifications, and main/alternate/exception flows of events for `SCRUM-302` (`SKN-69`) and `SCRUM-308` (`SKN-70`).

---

## 1. `SCRUM-302` (`SKN-69`) — Roommate Profile & Compatibility Scoring (`FR-41`, `FR-42`)

### User Story
> As a tenant (`BUYER_TENANT`), I want to save and update my roommate preferences (preferred city, monthly budget range with currency, target move-in date, lifestyle tags, and short bio) and have the system compute a fair `0–100` compatibility score between profiles so that I can later discover compatible roommates accurately.

### Formal Use Case: `UC-SKN-69` — Manage Roommate Profile & Compute Compatibility Score

| Field | Specification |
|---|---|
| **Use Case ID** | `UC-SKN-69` (`SCRUM-302` / `SKN-69`) |
| **Primary Actor** | Authenticated Tenant (`BUYER_TENANT`) |
| **Secondary / Collaborating Actors** | Location Catalog (`location` table via `LocationService`), System Compatibility Scorer (`RoommateCompatibilityScorer`) |
| **Requirements Covered** | `FR-41` (create/update roommate profile), `FR-42` (compute `0–100` compatibility score) |
| **Preconditions** | 1. The user is authenticated with a valid JWT carrying `ROLE_BUYER_TENANT`.<br>2. Seeded bilingual locations (`V2__seed_reference_data.sql`) exist in the database. |
| **Postconditions (Success)** | 1. The tenant's single `roommate_profile` row and `roommate_profile_tag` rows are persisted in PostgreSQL (`V70`).<br>2. Localized `RoommateProfileResponse` (including `governorateId` and `cityName` in `Accept-Language`) is returned.<br>3. Any pair of profiles can be deterministically scored on `[0, 100]` with breakdown fields. |
| **Diagrams** | [Use Case Diagram](./diagrams/SCRUM-302%20use%20case.png) \| [Interaction Diagram](./diagrams/SCRUM-302%20interaction.png) |

#### Main Flow of Events — Create Roommate Profile (`POST /api/roommates/profile`)
1. The tenant submits `POST /api/roommates/profile` with `cityId`, `budgetMin`, `budgetMax`, `budgetCurrency`, `moveInDate`, optional `lifestyleTags`, optional `bio`, and optional `Accept-Language`.
2. Spring Security verifies the caller holds `ROLE_BUYER_TENANT` before body validation (`SecurityConfig` + `@PreAuthorize`).
3. Bean Validation verifies required fields, positive `cityId`, `budgetMin`/`budgetMax >= 0.01` with at most 2 decimal places, valid `Currency` (`EGP`/`USD`), and `bio <= 500` characters.
4. `RoommateProfileServiceImpl` verifies the tenant does not already have a profile (`existsByTenantId`).
5. The service validates `budgetMax >= budgetMin`, `moveInDate >= LocalDate.now(clock)`, non-null `lifestyleTags` with no mutually exclusive pairs (`LifestyleTag.validateNoContradictions`), and verifies `cityId` is a `CITY` via `RoommateLocationLookup`.
6. `RoommateProfile.create(...)` trims `bio` (blank → `null`), defensively copies tags, sets `active = true`, and stamps `createdAt`/`updatedAt` from `Clock`.
7. The profile is persisted via `saveAndFlush(...)` and returned with `201 Created` and `Location: /api/roommates/profile/me`.

#### Alternate Flows
- **A1 — Retrieve Own Profile (`GET /api/roommates/profile/me`):** The tenant requests their profile with `Accept-Language` (`en` or `ar`); the system resolves the localized `cityName` and parent `governorateId` and returns `200 OK`.
- **A2 — Update Own Profile (`PUT /api/roommates/profile/me`):** The tenant submits updated preferences; the service runs the same validation pipeline, updates the existing profile in place while preserving `active` and `createdAt`, advances `updatedAt` via `Clock`, and returns `200 OK`.
- **A3 — Compute Compatibility Score (`RoommateCompatibilityScorer.score`):** Given two `RoommateProfile` instances, the scorer normalizes budgets to `EGP` (`1 USD = 50 EGP`), calculates `cityScore` (`0` or `35`), `budgetScore` (`0..30`), `moveInScore` (`0..20`), `lifestyleScore` (`0..15` minus `3` per mild conflict), and `conflictPenalty` (`20` per severe conflict), applies the proportional `0..30` tier cap when cities differ, clamps to `[0, 100]`, and returns `CompatibilityScoreResult`.

#### Exception Flows
- **E1 — Unauthenticated Caller (`401 Unauthorized`):** Missing or invalid JWT returns RFC 7807 `ProblemDetail` (`401`).
- **E2 — Non-Tenant Role (`403 Forbidden`):** `OWNER`, `AGENT`, `MAINTENANCE_STAFF`, or `ADMIN` receives `403` ProblemDetail before `@Valid` executes.
- **E3 — Duplicate Profile / Concurrent Submit (`409 Conflict`):** Existing `tenant_id` or concurrent `DataIntegrityViolationException` throws `RoommateProfileConflictException`, mapped to `409` ProblemDetail.
- **E4 — Validation / Domain Violation (`400 Bad Request`):** Inverted budget, past `moveInDate`, non-`CITY` / unknown `cityId`, `bio > 500`, or mutually exclusive tags (`SMOKER`+`NON_SMOKER`, `PET_FRIENDLY`+`NO_PETS`, `EARLY_BIRD`+`NIGHT_OWL`, `QUIET`+`SOCIAL`) return `400` ProblemDetail.
- **E5 — Profile Absent on Read/Update (`404 Not Found`):** `GET /me` or `PUT /me` before profile creation throws `ResourceNotFoundException` (`404` ProblemDetail).

---

## 2. `SCRUM-308` (`SKN-70`) — Roommate Profile Form (Form 17) & My Profile Screen (`FR-41`, `FR-12`, `NFR-06`)

### User Story
> As a tenant (`BUYER_TENANT`), I want an intuitive bilingual (English LTR / Arabic RTL) roommate profile form with cascading Governorate → City selection, clear lifestyle tag chips that prevent contradictory choices, and a clean My Profile summary screen where I can review and edit my saved preferences at any time.

### Formal Use Case: `UC-SKN-70` — Complete Form 17 & Manage My Roommate Profile in Angular SPA

| Field | Specification |
|---|---|
| **Use Case ID** | `UC-SKN-70` (`SCRUM-308` / `SKN-70`) |
| **Primary Actor** | Authenticated Tenant (`BUYER_TENANT`) |
| **Supporting System Components** | `NavbarComponent`, `roleGuard('BUYER_TENANT')`, `RoommateProfilePageComponent`, `RoommateProfileFormComponent` (Form 17), `RoommateProfileService`, `LanguageService`, `LocalizedCurrencyPipe` |
| **Requirements Covered** | `FR-41` (Form 17), `FR-12` (Arabic RTL / English LTR switching), `NFR-06` (responsive UI) |
| **Preconditions** | 1. The tenant is signed in with `BUYER_TENANT` role.<br>2. The `nav-roommates` link is visible in the top navigation bar. |
| **Postconditions (Success)** | 1. A first-time tenant creates their profile and transitions immediately to the My Profile summary view with a confirmation banner.<br>2. Returning tenants view their persisted profile (with localized city, currency, dates, tags, and bio) and can edit or cancel safely.<br>3. Switching between English and Arabic updates direction (`ltr`/`rtl`), labels, dates, currency formatting, and API-localized location names without losing form input. |
| **Diagrams** | [Use Case Diagram](./diagrams/SCRUM-308%20use%20case.png) \| [Interaction Diagram](./diagrams/SCRUM-308%20interaction.png) (verified end-to-end by [`roommate-profile-flow.spec.ts`](../../../frontend/e2e/roommate-profile-flow.spec.ts)) |

#### Main Flow of Events — First-Time Profile Creation & View
1. The tenant clicks **Roommates** (`nav-roommates`) in the navbar and navigates to `/roommates/profile`.
2. `roleGuard('BUYER_TENANT')` verifies authorization via `canMatch` and lazy-loads `RoommateProfilePageComponent`.
3. The page calls `GET /api/roommates/profile/me` with `Accept-Language`. Receiving `404`, it renders `RoommateProfileFormComponent` in Create mode (no Cancel button) and loads governorates from `GET /api/locations/governorates`.
4. The tenant selects a Governorate; the form fetches `GET /api/locations/cities?parentId=...`, enables the City dropdown, and the tenant picks a City.
5. The tenant selects Currency (`EGP` or `USD`), enters `budgetMin`, `budgetMax`, future `moveInDate`, toggles lifestyle tag chips, and optionally enters a bio (tracked by the `count / 500` counter).
6. The tenant submits the form; client-side validation passes, `bio` is trimmed (blank → `null`), and `POST /api/roommates/profile` succeeds with `201`.
7. The page switches to View mode (`roommate-profile-view`), displays the created confirmation toast (`roommate-profile-toast`), and renders localized city, `LocalizedCurrencyPipe` budget range, `DatePipe` move-in date, tag chips, bio, Active badge, and last-updated timestamp.

#### Alternate Flows
- **A1 — Returning Tenant View & Edit Flow:** `GET /me` returns `200`, rendering the My Profile summary view directly. Clicking **Edit Profile** (`roommate-edit-btn`) opens Form 17 pre-populated with saved `governorateId`, loaded cities with `cityId` selected, budget, currency, date, tags, bio, and a visible **Cancel** button. Clicking **Cancel** returns to View mode with zero HTTP writes; saving calls `PUT /api/roommates/profile/me` and shows the updated toast.
- **A2 — Contradictory Tag Chip Auto-Swap:** Clicking a tag whose opposite is already selected (e.g., `NON_SMOKER` while `SMOKER` is active) automatically deselects the opposite tag, selects the clicked tag, and displays a localized swap notice (`roommate-tag-swap-notice`).
- **A3 — Switching Governorate:** Changing the Governorate cancels any in-flight `getCities` request, clears the `cityId` selection, and loads the newly selected governorate's cities.
- **A4 — English ↔ Arabic Language Toggle:** Toggling language updates `<html dir="rtl" lang="ar">`. In View mode, the page re-fetches `GET /me` with `Accept-Language: ar` so `cityName`, `DatePipe`, and `LocalizedCurrencyPipe` render in Arabic. In Create/Edit mode, Form 17 reloads governorates and the selected governorate's cities in the new language without clearing selected IDs or unsaved form values.

#### Exception Flows
- **E1 — Client-Side Validation Errors:** Submitting with missing required fields, `budgetMin <= 0`, `budgetMax < budgetMin`, >2 decimal places, past `moveInDate`, or `bio > 500` marks controls touched, displays inline localized errors, and sends zero HTTP requests.
- **E2 — Concurrent Duplicate Creation (`409 Conflict`):** If `POST` returns `409`, Form 17 shows `ROOMMATES.ERRORS.ALREADY_EXISTS` and emits `conflictDetected`, prompting the page to recover cleanly via `GET /me` into View mode.
- **E3 — Transient Load Error (`500` / Network Failure):** If initial `GET /me` fails with a non-`404` status, the page displays a localized error card with a **Retry** button (`roommate-retry-btn`) rather than falsely entering Create mode.
- **E4 — Unauthorized Direct Navigation:** Anonymous visitors to `/roommates/profile` are redirected to `/auth/sign-in?returnUrl=%2Froommates%2Fprofile`; non-tenant roles are redirected to `/error?code=403`.

---

## 3. `SCRUM-356` (`SKN-76`) — Roommate Inbox, Conversation Screen & Navbar Unread Badge (`FR-44`, `FR-12`, `NFR-06`)

### User Story
> As a tenant (`BUYER_TENANT`), I want an inbox listing my roommate conversations with the latest message and unread counts, a conversation screen to read and send direct messages, and a live navbar unread badge so that I never miss messages from compatible roommate matches.

### Formal Use Case: `UC-SKN-76` — Browse Inbox, Read & Send Roommate Messages, and Track Unread Count

| Field | Specification |
|---|---|
| **Use Case ID** | `UC-SKN-76` (`SCRUM-356` / `SKN-76`, backed by `SKN-75` API) |
| **Primary Actor** | Authenticated Tenant (`BUYER_TENANT`) with an existing roommate profile |
| **Secondary / Collaborating Actors** | Recipient Tenant (`BUYER_TENANT`), `NavbarComponent`, `RoommateMessagingService` |
| **Requirements Covered** | `FR-44` (contact matched roommates & inbox messaging), `FR-12` (EN/AR RTL), `NFR-06` (responsive UI) |
| **Preconditions** | 1. Both sender and recipient tenants are authenticated `BUYER_TENANT` users with saved roommate profiles.<br>2. `/roommates/*` routes are guarded by `roleGuard('BUYER_TENANT')` via `canMatch`. |
| **Postconditions (Success)** | 1. The navbar displays `nav-roommate-unread-badge` when unread messages exist and resets when conversations are read or the user signs out.<br>2. Opening a conversation displays chronological message history, marks the conversation read (`PATCH .../read`), and updates the shared unread count immediately.<br>3. Sending a valid message (`1..2000` chars) persists via `POST /api/roommates/messages` and appends it to the thread. |

#### Main Flow of Events — Inbox & Conversation Flow
1. On authentication as `BUYER_TENANT`, `NavbarComponent` invokes `RoommateMessagingService.refreshUnreadCount()` (`GET /api/roommates/conversations?page=0&size=50`) and displays `nav-roommate-unread-badge` whenever total `unreadCount > 0`.
2. The tenant clicks **Messages** (`nav-roommate-inbox`) to open `/roommates/inbox` (`RoommateInboxComponent`).
3. The inbox loads `GET /api/roommates/conversations?page=0&size=20`, renders each conversation with participant identifier, last message snippet (prefixed with `"You: "` when sent by the current user), localized timestamp, and per-conversation unread badge (`inbox-unread-badge`).
4. The tenant selects a conversation, navigating to `/roommates/conversations/:conversationId` (`RoommateConversationComponent`).
5. The conversation screen fetches `GET /api/roommates/conversations/{id}/messages?page=0&size=50`, reverses the newest-first page into chronological order, and dispatches `PATCH /api/roommates/conversations/{id}/read`.
6. On `204 No Content`, `RoommateMessagingService` zeroes that conversation's unread count and recomputes `unreadCount()`, immediately updating `nav-roommate-unread-badge`.
7. The tenant enters a message (`1..2000` characters) in the send box and submits; `POST /api/roommates/messages` returns `201 Created`, appends the new message to the thread, and clears the input box.

#### Alternate Flows
- **A1 — Start Conversation from Suggested Matches:** Clicking **Message** (`suggestion-message-btn`) on a candidate card opens `/roommates/conversations/new?recipientId=...&name=...`. If an existing conversation with that tenant already exists, the screen redirects to `/roommates/conversations/:id`; otherwise, sending the first message creates the conversation and replaces the URL with `/roommates/conversations/:conversationId`.
- **A2 — Load Older Messages:** When `currentPage + 1 < totalPages`, clicking **Load older messages** (`conversation-load-older`) fetches the next page and prepends earlier messages in chronological order.
- **A3 — Language Switch (EN ↔ AR):** Toggling language updates `<html dir="rtl" lang="ar">`, translates all inbox/conversation/navbar strings, and formats dates with `ar` / `en-US` locale without horizontal overflow.

#### Exception Flows
- **E1 — Blank or Over-Limit Message:** Client validation prevents empty/whitespace-only or `>2000`-character submissions (`conversation-validation-error`) with zero HTTP requests.
- **E2 — Rate Limit Exceeded (`429 Too Many Requests`):** Sending more than 5 messages within 60 seconds triggers `429`; the send box displays a localized rate-limit alert (`conversation-send-error`) while preserving the user's draft text.
- **E3 — Load Failure / Retry:** Failed inbox or conversation fetches render a localized alert card with a **Retry** button.
