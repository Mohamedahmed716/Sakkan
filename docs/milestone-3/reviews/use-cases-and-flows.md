# SCRUM-277 Review use cases and flows

## UC-1: Tenant rates an agent after a completed viewing

**Actor:** Authenticated BUYER_TENANT  
**Preconditions:** The tenant has a completed viewing; SCRUM-270 review endpoints are integrated.

1. Tenant opens My Viewings.
2. The page loads the tenant's viewing records and calls `GET /api/reviews/my/viewings`.
3. After the reviewed-ID request succeeds, the page offers Rate agent for each `COMPLETED` viewing whose ID is not in that response.
4. Tenant opens the review form, selects a 1–5 rating, and optionally enters a comment up to 1000 characters.
5. The page calls `POST /api/reviews` with `viewingId`, `rating`, and the non-empty trimmed `comment`.
6. The server checks tenant ownership and completed status, resolves the agent, and rejects duplicate or ineligible submissions.
7. On success, the form shows confirmation and the prompt is suppressed for that viewing in the current page state. The next page load reads the updated reviewed-ID list.

**Postcondition:** The backend owns the immutable review record and rating aggregate. The UI does not allow editing or submitting a second review for the same viewing. Showing the aggregate on an agent profile is owned by M2 Agent Directory story SCRUM-286 and is outside this branch.

## UC-2: Viewing is ineligible or already reviewed

1. Page loads viewing and reviewed-ID data.
2. If viewing status is not `COMPLETED`, the role is not BUYER_TENANT, or the viewing ID is already reviewed, no prompt is rendered.
3. The backend remains authoritative if a client sends a stale or manipulated request.

## UC-3: Eligibility lookup fails

1. The reviewed-ID request fails or is unauthorized.
2. The page keeps review prompts hidden (fail-closed behavior) to avoid inviting a duplicate.
3. The regular My Viewings list remains available; the eligibility error does not change viewing status.

## UC-4: Review submission fails

1. Tenant enters a rating and optional comment and submits.
2. The page displays localized error feedback and retains entered values so the tenant can retry.
3. The backend returns the appropriate validation, authorization, or conflict response; duplicate handling remains server-side.

## Test evidence

- Angular focused review/My Viewings suite: 13 tests passed.
- Playwright mocked tenant review flow: passed.
- Frontend lint and production build: passed.

The frontend consumes routes implemented by SCRUM-270. The feature needs SCRUM-270 integrated before it is usable against the dev backend. The profile rating display depends on SCRUM-286; this branch does not claim to verify that dependent UI.
