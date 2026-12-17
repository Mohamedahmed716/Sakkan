# Testing Inventory, Localization & Reproducible Verification

Test coverage, EN/AR localization parity, logical RTL compliance, and reproducible CLI commands for the Milestone 3 Roommate Matching module (`SCRUM-302` / `SKN-69` and `SCRUM-308` / `SKN-70`).

---

## 1. Backend Test Inventory (`com.sakan.roommate`)

All 3 Roommate test classes (**21 test method declarations / 38 JUnit test executions**) reside under [`backend/src/test/java/com/sakan/roommate/`](../../../backend/src/test/java/com/sakan/roommate). Full backend verification (`mvn verify`) passes **890 / 890 tests** and satisfies the **>= 60% JaCoCo line coverage gate**.

| Test Class | Layer & JUnit Tags | Declarations (Executions) | Key Invariants Verified |
|---|---|---|---|
| [`RoommateCompatibilityScorerTest`](../../../backend/src/test/java/com/sakan/roommate/service/RoommateCompatibilityScorerTest.java) | Scorer (`@UnitTest`, 4 `@RegressionTest`) | 9 (`7 @Test`, `2 @ParameterizedTest` → **21** runs) | Null rejection, all 4 single-profile contradictory tag pairs, identical profiles (populated & empty tags → `100`), different-city proportional tier cap (`0..30`, including `18` with severe conflict), budget exact/point/IoU/touching/gap boundaries (`10%`/`25%`/`50%`) + `EGP`/`USD` equivalence, all 10 move-in day thresholds (`0..180`), mild (`-3`) & severe (`-20` / `-40`) penalties + floor clamping at `0`, and full-matrix symmetry + `[0, 100]` bounds |
| [`RoommateProfileServiceTest`](../../../backend/src/test/java/com/sakan/roommate/service/RoommateProfileServiceTest.java) | Service (`@UnitTest`) | 8 (`8 @Test` → **8** runs) | Create happy path with `Clock` timestamps & localized city summary, blank `bio → null` & `null` tags → empty, duplicate tenant & concurrent `DataIntegrityViolationException` → `409`, inverted budget / past move-in date / non-city ID / contradictory & null tags → `400`, `getMyProfile` found/`404`, `updateMyProfile` preserving `active` & `createdAt` + `404`/validation, and `hasProfile` delegation |
| [`RoommateProfileControllerIT`](../../../backend/src/test/java/com/sakan/roommate/web/RoommateProfileControllerIT.java) | Web + DB (`@IntegrationTest`, 3 `@RegressionTest`) | 4 (`2 @Test`, `2 @ParameterizedTest` → **9** runs) | Anonymous `401` ProblemDetail on `POST`/`GET /me`/`PUT /me`, non-tenant roles (`OWNER`, `AGENT`, `MAINTENANCE_STAFF`, `ADMIN`) `403` before `@Valid` even on `{}` body, full `BUYER_TENANT` lifecycle (`404` → `201` + `Location` → `409` → `Accept-Language: ar` Arabic `cityName` → `200` `PUT` + reload persistence), and `400` rejections (inverted/zero budget, past date, contradictory tags, governorate ID, `bio > 500`) |

### Cross-Cutting Security, Architecture, Tag & Migration Meta-Tests

| Test Class | Tags | Executions | Relevance to Roommates |
|---|---|---|---|
| [`NoAccidentalPermitAllIT`](../../../backend/src/test/java/com/sakan/common/security/NoAccidentalPermitAllIT.java) | `@IntegrationTest`, `@RegressionTest` | 8 | Verifies all 3 `/api/roommates/profile*` handlers return `401` anonymously and carry `@PreAuthorize` |
| [`RbacEndpointMatrixIT`](../../../backend/src/test/java/com/sakan/common/security/RbacEndpointMatrixIT.java) | `@IntegrationTest`, `@RegressionTest` | 30 | Verifies global `application/problem+json` `401` and `403`-before-validation contracts |
| [`ArchitectureRulesTest`](../../../backend/src/test/java/com/sakan/architecture/ArchitectureRulesTest.java) | `@UnitTest`, `@RegressionTest` | 7 | Enforces controller → service → repository layering, no `@Entity` controller returns, zero `common → roommate` coupling, and zero cross-module repository imports from `com.sakan.roommate` |
| [`TestTagAnnotationsTest`](../../../backend/src/test/java/com/sakan/support/tags/TestTagAnnotationsTest.java) | `@UnitTest` | 5 | Confirms `@UnitTest`, `@IntegrationTest`, and `@RegressionTest` tag composition |
| [`BaselineMigrationIT`](../../../backend/src/test/java/com/sakan/support/migration/BaselineMigrationIT.java) | `@IntegrationTest` | 3 | Verifies clean (`public`) and legacy (`scrum23_legacy`, baselined at `V31`) Flyway migration up through `V70` on PostGIS without altering seeded counts |

---

## 2. Frontend Test Inventory (Vitest & Playwright)

Executed via `@angular/build:unit-test` (Vitest `^5.0.0` + `jsdom`). Full frontend suite stands at **51 spec files / 317 passing `it()` tests** (`ng lint` clean, `ng build` clean with lazy chunk `roommate-profile-page-component`).

### Roommate Feature Specs (`17` Vitest tests)

| Spec File | `it()` Count | Key Scenarios Verified |
|---|---|---|
| [`roommate-profile.service.spec.ts`](../../../frontend/src/app/features/roommates/services/roommate-profile.service.spec.ts) | 5 | Exact URLs, query params, HTTP verbs, payloads, and `Accept-Language` header switching (`en` vs `ar`) across `getGovernorates`, `getCities`, `getMyProfile`, `createProfile`, and `updateMyProfile` with `httpMock.verify()` |
| [`roommate-profile-form.component.spec.ts`](../../../frontend/src/app/features/roommates/roommate-profile-form/roommate-profile-form.component.spec.ts) | 6 | Governorate load & cascading cities with `cityId` reset + in-flight cancellation, all validation errors blocking `POST` (required, `<=0`, inverted budget, `>2` decimals, past date, `bio > 500`), all 4 contradictory tag auto-swaps + swap notice, create with bio trim / blank→`null` + `409` `conflictDetected`, Edit mode pre-population / `PUT` / Cancel, and `en → ar` reload preserving form values |
| [`roommate-profile-page.component.spec.ts`](../../../frontend/src/app/features/roommates/roommate-profile-page/roommate-profile-page.component.spec.ts) | 6 | `404` → Create mode + save toast, `200` → My Profile summary view (localized currency, dates, tags/bio + empty & paused states), `500` → retryable error state + Retry recovery, Edit → Cancel (no HTTP write) & Edit → Save toast, `409` `conflictDetected` recovery via `GET /me`, and `en → ar` `GET /me` refresh in View mode (with `registerLocaleData(localeAr)` and zero `NG0701`) vs. no reload in Edit mode |

### Touched Shared Specs (`21` Vitest tests) & Playwright E2E (`1` E2E journey)

| Spec File | Tests | Roommate Integration Verified |
|---|---|---|
| [`app.routes.rbac.spec.ts`](../../../frontend/src/app/app.routes.rbac.spec.ts) | 11 | `/roommates` in protected `canMatch` list, `'' → 'profile'` redirect, `BUYER_TENANT` allowed, anonymous → `/auth/sign-in?returnUrl=%2Froommates%2Fprofile`, and `OWNER`/`AGENT`/`MAINTENANCE_STAFF`/`ADMIN` → `/error?code=403` |
| [`navbar.component.spec.ts`](../../../frontend/src/app/shared/components/navbar/navbar.component.spec.ts) | 11 | `nav-roommates`, `nav-roommate-suggestions`, and `nav-roommate-inbox` + reactive `nav-roommate-unread-badge` (`99+` cap & `0` hide) rendered strictly for `BUYER_TENANT`; zero physical directional Tailwind classes |
| [`roommate-messaging.service.spec.ts`](../../../frontend/src/app/features/roommates/services/roommate-messaging.service.spec.ts) | 4 | `listConversations`, `listMessages`, `sendMessage`, `markRead` decrementing shared `unreadCount`, and `BUYER_TENANT`-gated `refreshUnreadCount` |
| [`roommate-inbox.component.spec.ts`](../../../frontend/src/app/features/roommates/roommate-inbox/roommate-inbox.component.spec.ts) | 4 | Conversation list with unread badges & last-message previews, empty state, retryable error recovery, and pagination |
| [`roommate-conversation.component.spec.ts`](../../../frontend/src/app/features/roommates/roommate-conversation/roommate-conversation.component.spec.ts) | 4 | Chronological rendering + auto `markRead`, blank validation + `429` rate-limit handling, new conversation via `recipientId` query param, and load-older pagination |
| [`roommate-profile-flow.spec.ts`](../../../frontend/e2e/roommate-profile-flow.spec.ts) | 1 (Playwright) | End-to-end journey: unique `BUYER_TENANT` registration, UI login, navbar navigation, Create validation, cascading Governorate → City reset, contradictory tag auto-swap, `POST` + reload persistence, Edit → Cancel → Edit (`USD 100–180`), and Arabic RTL check (`dir="rtl"`, `lang="ar"`, Arabic `cityName`, zero `NG0701`/page errors, zero horizontal overflow) |
| [`roommate-messaging-flow.spec.ts`](../../../frontend/e2e/roommate-messaging-flow.spec.ts) | 1 (Playwright) | End-to-end messaging flow (`SCRUM-362`): navbar unread badge `2`, inbox unread counts & previews, opening conversation clears navbar badge via `PATCH .../read`, blank validation + message send, and Arabic RTL check with zero overflow or console errors |

---

## 3. Localization (`en.json` / `ar.json`) & Logical RTL Compliance

- **Translation Parity:** [`en.json`](../../../frontend/public/assets/i18n/en.json) and [`ar.json`](../../../frontend/public/assets/i18n/ar.json) define `NAV.ROOMMATES` (`"Roommates"` / `"شركاء السكن"`) and the `ROOMMATES` namespace (**77 leaf keys** across `PAGE`, `STATUS`, `SECTIONS`, `VIEW`, `FORM`, `TAGS`, `VALIDATION`, `ACTIONS`, `FEEDBACK`, and `ERRORS`) with **100% EN/AR parity, 0 missing keys, and 0 unused keys**.
- **Shared Locale & Currency Reuse:** Reuses [`LocalizedCurrencyPipe`](../../../frontend/src/app/shared/pipes/localized-currency.pipe.ts) for `EGP`/`USD` budget ranges and Angular `DatePipe` bound to `dateLocale()` (`'ar'` / `'en-US'`) backed by `registerLocaleData(localeAr)` in [`app.config.ts`](../../../frontend/src/app/app.config.ts).
- **Logical Tailwind CSS v4 (`FR-12`, `NFR-06`):** All files under `frontend/src/app/features/roommates/` and `navbar.component.ts` contain **0 physical directional Tailwind classes** (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right`, `border-l*`, `border-r*`), using strictly logical utilities (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `border-s-4`).

---

## 4. Reproducible Verification Commands

### Backend (Maven + Testcontainers PostGIS)
```bash
# Targeted Roommate unit + integration tests (requires Docker)
./backend/mvnw -B -f backend/pom.xml test \
  -Dtest="RoommateCompatibilityScorerTest,RoommateProfileServiceTest,RoommateProfileControllerIT"

# Security, ArchUnit, tag, and Flyway migration gates (requires Docker)
./backend/mvnw -B -f backend/pom.xml test \
  -Dtest="NoAccidentalPermitAllIT,RbacEndpointMatrixIT,ArchitectureRulesTest,TestTagAnnotationsTest,BaselineMigrationIT"

# Full backend verification + JaCoCo >= 60% coverage gate
./backend/mvnw -B -f backend/pom.xml verify
```

### Frontend (Angular 22 + Vitest + ESLint + Playwright)
```bash
# Run all 51 Vitest spec files (317 tests)
cd frontend && CI=true ./node_modules/.bin/ng test --watch=false

# Run ESLint and production build
cd frontend && CI=true npm run lint && CI=true npm run build

# List or execute Roommate Playwright E2E (requires running frontend :4200 + backend API)
cd frontend && npx playwright test --list e2e/roommate-profile-flow.spec.ts
cd frontend && npx playwright test e2e/roommate-profile-flow.spec.ts
```
