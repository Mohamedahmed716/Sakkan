# Milestone 3 — Report a Listing and Reported Listings

`SCRUM-325` (`SKN-72`) covers Form 21 (report a listing) and Form 23 (admin review of reported listings). The screens use the report API delivered in `SCRUM-317`.

## UC-SKN-72-1 — Report a listing

| Field | Specification |
| --- | --- |
| Primary actor | Signed-in user viewing a published listing |
| Preconditions | The listing is published and the user is signed in. |
| Success | An open report containing the listing ID and reason is created and a confirmation is displayed. |
| Interface | `/listings/:id`, `POST /api/reports` |

### Main flow

1. The user opens a published listing and selects **Report listing**.
2. The form asks for a reason. The user enters a reason and submits it.
3. The client trims the reason and sends it with the listing ID.
4. The API creates an open report. The form closes and displays confirmation.

### Alternate and exception flows

- A blank reason is rejected before submission. The reason is limited to 2,000 characters.
- Cancel closes the form without sending a request.
- If an open report already exists, the API returns 409. The form stays open and explains the duplicate.
- If the request fails, the form displays an error and allows another attempt.

## UC-SKN-72-2 — Review reported listings

| Field | Specification |
| --- | --- |
| Primary actor | Administrator |
| Preconditions | The administrator is signed in and has the ADMIN role. |
| Success | A report is dismissed or the listing is archived and the report is closed. The queue refreshes. |
| Interface | `/admin/reports`, `GET /api/admin/reports?status=OPEN`, `PATCH /api/admin/reports/:id/dismiss`, `PATCH /api/admin/reports/:id/remove` |

### Main flow

1. The administrator opens **Reported listings** from the admin dashboard.
2. The screen loads a page of open reports, showing the listing, reporter, date and reason.
3. The administrator dismisses a report or selects **Remove listing** and confirms the archive action.
4. The API closes the report. The screen displays the result and reloads the open queue.

### Alternate and exception flows

- Pagination loads the next or previous page when available.
- Cancelling removal leaves the report and listing unchanged.
- An empty queue displays a message. A failed request displays an error for retry.
- The API enforces administrator access and validates report status transitions.

## Verification

Frontend service and component tests cover request contracts, required reasons, duplicate responses, queue loading and moderation actions. The Playwright flow in `frontend/e2e/reported-listings-flow.spec.ts` covers submission, dismissal and confirmed removal using intercepted API responses. Existing Swagger operations and Flyway migration V74 define the API and schema used by these screens.
