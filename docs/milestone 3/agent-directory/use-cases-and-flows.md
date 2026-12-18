# Milestone 3 Report — Agent Directory & Public Profile (`SKN-67` / `SKN-68`)

Module report covering **Member 2**'s Milestone 3 deliverables for **Reviews and Agent Directory** (`FR-46`, `FR-47`, Listing 20; Jira `SCRUM-286` and `SCRUM-292`).

---

## 1. Module Summary & Scope

- **Backend (`SCRUM-286` / `SKN-67`):** Public endpoints `GET /api/agents` (sorted directory with optional `minRating` and pagination) and `GET /api/agents/{id}` (public agent profile with `averageRating`, `reviewCount`, and paginated review history), backed by `V38__add_agent_profile_rating_indexes.sql`.
- **Frontend (`SCRUM-292` / `SKN-68`):** Public `/agents` directory screen (`AgentsDirectoryComponent`), `/agents/:id` public profile page (`AgentProfileComponent`), navigation bar link (`NAV.AGENTS`), listing detail agent profile link (`PropertyDetailComponent`), bilingual EN/AR translations with RTL-safe logical styling, Vitest component specs, and Playwright E2E spec.
- **M4 Coordination (`SKN-72`):** On `PropertyDetailComponent`, the agent profile card (`data-testid="detail-agent-card"`) is placed in the main content column beneath the Amenities section, leaving the right/end sidebar action area unobstructed for M4's "Report listing" button.
- **Reserve Sub-Task (`3028`):** Surprise requirement `FR-51` is deferred until announced and excluded from this deliverable.

---

## 2. User Stories & Use Cases

### `UC-SKN-67A` — Browse Agents Directory
- **Actor:** Visitor, Buyer/Tenant, Owner, Agent, or Admin (public access).
- **Precondition:** At least one enabled `AGENT` account may exist in the system.
- **Main Flow:**
  1. Actor selects **Agents** in the navigation bar or navigates to `/agents`.
  2. Frontend calls `GET /api/agents?sort=rating,desc&page=0&size=12`.
  3. System displays agent cards ordered by average rating descending (then review count descending, user ID ascending), showing username, average rating (`0.00` when unrated), review count, optional phone, and **View profile** link.
- **Alternate Flows:**
  - *A1 (Sort/Filter):* Actor selects `rating,asc` or `reviews,desc`, or sets `minRating` (`1+` to `4+`). Frontend resets `page` to `0` and queries `GET /api/agents` with the updated parameters.
  - *A2 (Pagination):* Actor clicks **Previous** or **Next**; frontend loads the requested page.
  - *A3 (Empty Directory):* When no enabled agents exist, frontend renders the unfiltered empty state (`AGENTS.EMPTY.TITLE`).
  - *A4 (Empty Filtered Result):* When `minRating` matches no agents, frontend renders the filtered empty state with a **Clear filters** button that resets filters and reloads.
- **Exception Flow:**
  - *E1 (API Failure):* On network or 5xx error, frontend displays an accessible error alert (`AGENTS.DIRECTORY.LOAD_ERROR`).

### `UC-SKN-67B` — View Agent Public Profile & Review History
- **Actor:** Visitor or Authenticated User (public access).
- **Precondition:** Actor has an agent ID (via directory card or listing detail link).
- **Main Flow:**
  1. Actor navigates to `/agents/:id`.
  2. Frontend calls `GET /api/agents/{id}?page=0&size=10`.
  3. System displays the agent header card (initial badge, username, optional phone, average rating badge, review count) and paginated reviews ordered newest first (`createdAt DESC, id DESC`) with sanitized reviewer display names.
- **Alternate Flows:**
  - *A1 (No Reviews):* Agent has zero reviews; average rating displays `0.00` and review section renders `AGENTS.PROFILE.NO_REVIEWS_TITLE`.
  - *A2 (Review Pagination):* When `totalPages > 1`, actor navigates review pages via **Previous** / **Next**.
- **Exception Flows:**
  - *E1 (Non-Agent, Disabled, or Unknown ID):* Non-numeric IDs are rejected client-side without an API call; `404` responses render the not-found state with a back-to-directory link.
  - *E2 (API Error):* Non-404 errors render `AGENTS.PROFILE.LOAD_ERROR`.

### `UC-SKN-68A` — Navigate from Listing Detail to Agent Profile
- **Actor:** Visitor or Buyer/Tenant viewing a published listing.
- **Precondition:** Listing has a non-null `agentId`.
- **Main Flow:**
  1. Actor opens `/listings/:id`.
  2. System renders the Listing Agent card beneath the Amenities section.
  3. Actor clicks **View agent profile** (`[routerLink]="['/agents', prop.agentId]"`).
  4. Browser navigates to `/agents/:agentId` (`UC-SKN-67B`).
- **Alternate Flow:**
  - *A1 (No Assigned Agent):* When `agentId` is `null` or `undefined`, the agent card is omitted.

### `UC-SKN-68B` — Language Switching (EN/AR) & RTL Layout
- **Actor:** Visitor or Authenticated User.
- **Main Flow:**
  1. Actor clicks the navbar language toggle (`العربية` / `English`).
  2. `LanguageService` switches Transloco active language and sets `dir="rtl"` / `dir="ltr"`.
  3. Directory, profile, empty states, and listing detail link render translated strings with logical Tailwind spacing (`ps-`, `pe-`, `ms-`, `me-`), keeping phone numbers `dir="ltr"`.
