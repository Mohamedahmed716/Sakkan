# Flyway Migration Notes — `SCRUM-286` (`SKN-67`)

## `V38__add_agent_profile_rating_indexes.sql`

Follows `SCRUM-270`'s `V37__create_reviews_and_agent_rating_summary.sql` (which created `agent_profile` and `review` plus `idx_review_agent_created`).

### Indexes Added

| Index | Table | Definition | Purpose |
|---|---|---|---|
| `idx_agent_profile_rating_sort` | `agent_profile` | `(COALESCE(avg_rating, 0.00) DESC, review_count DESC, user_id ASC)` | Supports the default directory sort (`rating,desc`) with deterministic tie-breakers (`review_count DESC, user_id ASC`) |
| `idx_agent_profile_avg_rating` | `agent_profile` | `(avg_rating DESC NULLS LAST, review_count DESC, user_id ASC) WHERE avg_rating IS NOT NULL` | Partial index supporting `minRating > 0` directory queries without scanning unrated rows |
| `idx_user_roles_role_id_user_id` | `user_roles` | `(role_id, user_id)` | Reverses the `(user_id, role_id)` primary key order to speed up `AGENT` role lookups when building the directory |

### Query Notes
- `JdbcAgentDirectoryRepository` executes a `SELECT COUNT(*)` short-circuit before running the paginated `LIMIT ? OFFSET ?` query.
- When `minRating` is `null` or `0`, no `avg_rating` predicate is added so unrated agents (`COALESCE(ap.avg_rating, 0.00)`) remain visible in the directory.
- When `minRating > 0`, `AND ap.avg_rating >= ?` is appended so `idx_agent_profile_avg_rating` can satisfy the filter.
