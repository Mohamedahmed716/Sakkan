# Agent Profile & Directory API — REST & Security Reference (`SCRUM-286` / `SKN-67`)

Swagger tag: **`Agents`** (`Public agent directory and agent profiles`).

---

## 1. Security Rules (`SecurityConfig`)

Both endpoints are intentionally public read endpoints configured before `.anyRequest().authenticated()`:

```java
.requestMatchers(HttpMethod.GET, "/api/agents", "/api/agents/*").permitAll()
```

No PII (email, password hash, disabled accounts) is exposed. Reviewer display names are resolved from enabled users and sanitized so blank or email-like usernames render as `Tenant #<reviewerId>`.

---

## 2. `GET /api/agents` — Browse Agents Directory

Returns enabled users holding the `AGENT` role, wrapped in `PageResponse<AgentDirectoryItemResponse>`.

### Query Parameters

| Name | Type | Default | Validation | Description |
|---|---|---|---|---|
| `minRating` | `BigDecimal` | `null` | `0 <= minRating <= 5` | When `> 0`, filters `ap.avg_rating >= minRating` (excludes unrated agents). When `0` or omitted, includes unrated agents (`0.00`). |
| `sort` | `String` | `rating,desc` | `rating,desc`, `rating`, `rating,asc`, `reviews,desc`, `reviews` | Sort order; deterministic tie-breakers applied on `review_count DESC, u.id ASC`. |
| `page` | `int` | `0` | `>= 0` | Zero-based page index. |
| `size` | `int` | `12` | `1 .. 50` | Page size. |

### Responses
- **`200 OK`**: `PageResponse<AgentDirectoryItemResponse>` (`id`, `username`, `phone`, `averageRating`, `reviewCount`).
- **`400 Bad Request`**: RFC 7807 `ProblemDetail` if `minRating`, `sort`, `page`, or `size` is invalid.

---

## 3. `GET /api/agents/{id}` — Agent Public Profile

Returns public details, aggregate rating summary, and paginated review history for an enabled `AGENT`.

### Path & Query Parameters

| Name | Location | Type | Default | Validation | Description |
|---|---|---|---|---|---|
| `id` | Path | `Long` | — | Required | Target agent user ID |
| `page` | Query | `int` | `0` | `>= 0` | Zero-based review history page index |
| `size` | Query | `int` | `10` | `1 .. 50` | Review history page size |

### Responses
- **`200 OK`**: `AgentProfileResponse` (`id`, `username`, `phone`, `averageRating`, `reviewCount`, `reviews: PageResponse<AgentReviewItemResponse>`). Reviews are ordered newest first (`createdAt DESC, id DESC`).
- **`400 Bad Request`**: RFC 7807 `ProblemDetail` on invalid `page`/`size` or type mismatch.
- **`404 Not Found`**: RFC 7807 `ProblemDetail` when the user does not exist, is disabled, or does not have the `AGENT` role.
