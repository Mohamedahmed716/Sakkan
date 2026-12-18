# Flyway Migrations — Roommate Matching (`V70`–`V79`)

Database schema reference for the Milestone 3 Roommate Matching module (`SCRUM-302` / `SKN-69`: FR-41 Roommate Profile and FR-42 Compatibility Scoring).

---

## 1. Migration Inventory

| Version / Story | Script | Action | Summary |
|---|---|---|---|
| `V70` (`SCRUM-302` / `SKN-69`) | [`V70__create_roommate_profile_table.sql`](../../../backend/src/main/resources/db/migration/V70__create_roommate_profile_table.sql) | 2 `CREATE TABLE` + 2 indexes | Creates `roommate_profile` and `roommate_profile_tag` with budget, currency, tag `CHECK` constraints, and active candidate lookup indexes |
| `V71` (`SCRUM-333` / `SKN-73`) | [`V71__add_roommate_profile_suggestion_indexes.sql`](../../../backend/src/main/resources/db/migration/V71__add_roommate_profile_suggestion_indexes.sql) | 2 partial covering indexes | Adds `idx_roommate_profile_active_city_updated` and `idx_roommate_profile_active_updated` (`WHERE active = TRUE`, `INCLUDE (tenant_id)`) for top-500 Index-Only Scans in FR-43 ranked suggestions |
| `V72` (`SCRUM-350` / `SKN-75`) | [`V72__create_roommate_messaging.sql`](../../../backend/src/main/resources/db/migration/V72__create_roommate_messaging.sql) | 2 `CREATE TABLE` + 4 indexes | Creates `roommate_conversation` (canonical `participant_low_id < participant_high_id` pair) and `roommate_message` with body length constraint and inbox/rate-limit indexes |
| `V73` (`SCRUM-352` / `SKN-75`) | [`V73__add_roommate_conversation_read_cursors.sql`](../../../backend/src/main/resources/db/migration/V73__add_roommate_conversation_read_cursors.sql) | `ALTER TABLE` | Adds `last_read_low_message_id` and `last_read_high_message_id` nullable FK cursors on `roommate_conversation` for per-participant unread counts |

---

## 2. `V70__create_roommate_profile_table.sql` (`SCRUM-302` / `SKN-69`)

Creates `roommate_profile` and `roommate_profile_tag` backing [`RoommateProfile.java`](../../../backend/src/main/java/com/sakan/roommate/domain/RoommateProfile.java) and [`LifestyleTag.java`](../../../backend/src/main/java/com/sakan/roommate/domain/LifestyleTag.java).

### Table: `roommate_profile`

| Column | PostgreSQL Type | Nullability & Default | Foreign Key / Notes |
|---|---|---|---|
| `id` | `BIGSERIAL` | `PRIMARY KEY` | Surrogate profile identifier |
| `tenant_id` | `BIGINT` | `NOT NULL`, `UNIQUE` | `REFERENCES users (id) ON DELETE CASCADE` — enforces at most one roommate profile per `BUYER_TENANT` (concurrent inserts translate to HTTP `409`) |
| `city_id` | `BIGINT` | `NOT NULL` | `REFERENCES location (id) ON DELETE RESTRICT` — validated at service layer to be a `CITY` node in `location` |
| `budget_min` | `NUMERIC(12, 2)` | `NOT NULL` | Minimum monthly rent budget (`> 0`) |
| `budget_max` | `NUMERIC(12, 2)` | `NOT NULL` | Maximum monthly rent budget (`>= budget_min`; allows single-point budgets) |
| `budget_currency` | `VARCHAR(3)` | `NOT NULL` | ISO currency code (`EGP` or `USD`), constrained by `chk_roommate_profile_currency` |
| `move_in_date` | `DATE` | `NOT NULL` | Desired move-in date (validated today or future on create/update) |
| `bio` | `VARCHAR(500)` | `NULL` | Optional short bio (trimmed; blank normalized to `NULL`) |
| `active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Controls visibility in candidate matching (`findByActiveTrueAndTenantIdNot`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp supplied via injected `Clock` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Last update timestamp supplied via injected `Clock` |

#### `CHECK` Constraints (`roommate_profile`)
- `chk_roommate_profile_budget_positive`: `budget_min > 0 AND budget_max >= budget_min`
- `chk_roommate_profile_currency`: `budget_currency IN ('EGP', 'USD')`

### Table: `roommate_profile_tag`

| Column | PostgreSQL Type | Nullability & Key | Foreign Key / Notes |
|---|---|---|---|
| `profile_id` | `BIGINT` | `NOT NULL`, composite `PK (profile_id, tag)` | `REFERENCES roommate_profile (id) ON DELETE CASCADE` |
| `tag` | `VARCHAR(40)` | `NOT NULL`, composite `PK (profile_id, tag)` | Constrained by `chk_roommate_profile_tag` |

#### `CHECK` Constraint (`roommate_profile_tag`)
- `chk_roommate_profile_tag`:
  `tag IN ('NON_SMOKER', 'SMOKER', 'PET_FRIENDLY', 'NO_PETS', 'EARLY_BIRD', 'NIGHT_OWL', 'QUIET', 'SOCIAL', 'TIDY', 'GUESTS_OK', 'STUDIOUS', 'WORK_FROM_HOME')`

*(Mutually exclusive single-profile pairs — `SMOKER`/`NON_SMOKER`, `PET_FRIENDLY`/`NO_PETS`, `EARLY_BIRD`/`NIGHT_OWL`, `QUIET`/`SOCIAL` — are enforced in `LifestyleTag.validateNoContradictions(...)` and `RoommateProfile`.)*

### Indexes (`V70`)
- `idx_roommate_profile_active_city` on `roommate_profile (active, city_id)` — accelerates active candidate filtering by preferred city for FR-43 match ranking.
- `idx_roommate_profile_active_budget` on `roommate_profile (active, budget_currency, budget_min, budget_max)` — accelerates active candidate lookup and budget-range filtering.

---

## 3. `V71__add_roommate_profile_suggestion_indexes.sql` (`SCRUM-333` / `SKN-73`)

Adds two partial covering indexes on `roommate_profile` supporting `RoommateSuggestionRepository` bounded top-500 candidate pre-filtering (`FR-43`, `SCRUM-337`) without table-heap fetches or extra sort steps:

| Index | Columns & Predicate | Purpose |
|---|---|---|
| `idx_roommate_profile_active_city_updated` | `(city_id, updated_at DESC, id ASC) INCLUDE (tenant_id) WHERE active = TRUE` | Serves `scope=city` (and the same-city first pass of `scope=all`) via PostgreSQL Index-Only Scan |
| `idx_roommate_profile_active_updated` | `(updated_at DESC, id ASC) INCLUDE (tenant_id, city_id) WHERE active = TRUE` | Serves the cross-city overflow pass of `scope=all` via PostgreSQL Index-Only Scan |

Both statements use `CREATE INDEX IF NOT EXISTS` to stay idempotent with `BaselineMigrationIT`.

---

## 4. `V72` & `V73` Roommate Messaging Tables (`SCRUM-350` / `SCRUM-352` / `SKN-75`)

- `V72__create_roommate_messaging.sql` creates `roommate_conversation` (unique canonical pair `participant_low_id < participant_high_id` referencing `users(id)`) and `roommate_message` (`body VARCHAR(2000)` with `chk_roommate_message_body`), plus inbox sorting (`idx_roommate_conversation_low_recent`, `idx_roommate_conversation_high_recent`) and sender rate-limit window indexes (`idx_roommate_message_sender_window`).
- `V73__add_roommate_conversation_read_cursors.sql` adds `last_read_low_message_id` and `last_read_high_message_id` (`REFERENCES roommate_message(id) ON DELETE SET NULL`) so each participant's unread count is computed cleanly without mutating individual message rows.

---

## 5. Version Range Allocation & Baseline Compatibility

- **Reserved Version Band (`V70`–`V79`):** Milestone 3 allocates `V70`–`V79` to the Roommate Matching module (`V70` profile & tags; `V71`–`V79` reserved headroom for FR-44 in-platform roommate contact/messaging), sitting cleanly above Milestone 2's highest migration (`V61__create_lead_table.sql`) without colliding with `V35`–`V39` (Maintenance), `V50`–`V59` (Contracts/Payments), or `V60`–`V69` (Leads).
- **Out-of-Order Execution:** [`application.yml`](../../../backend/src/main/resources/application.yml) keeps `spring.flyway.out-of-order: true` so parallel Milestone 3 branches merged in any order apply cleanly on shared development databases while fresh environments execute `V1` → `V70` in strict version order.
- **Idempotency & `BaselineMigrationIT` Compatibility:** Both `CREATE TABLE` statements and both `CREATE INDEX` statements use `IF NOT EXISTS`, and `V70` performs no DML on seeded reference tables (`roles`, `property_type`, `amenity`, `location`). Clean-schema (`public`) and legacy-upgrade (`scrum23_legacy`, baselined at `V31`) execution up through `V70` is verified against a real PostGIS Testcontainer in [`BaselineMigrationIT.java`](../../../backend/src/test/java/com/sakan/support/migration/BaselineMigrationIT.java).
