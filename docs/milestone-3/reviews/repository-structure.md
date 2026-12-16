# Repository structure verified for Reviews (Milestone 3)

This inventory was checked from the repository root with `find` and `git ls-files`, against the checked-out `dev` base and the SCRUM-270 feature branch. It records the real paths relevant to SCRUM-270 and SCRUM-277; it does not infer paths from the member README.

## Backend module

The backend is a Spring Boot Maven module under `backend/`. Feature code follows a package-per-domain layout under `backend/src/main/java/com/sakan/<feature>/`, commonly split into `domain`, `dto`, `repository`, `service`, and `web` packages. The review feature follows that convention:

- `backend/src/main/java/com/sakan/review/domain/`
- `backend/src/main/java/com/sakan/review/dto/`
- `backend/src/main/java/com/sakan/review/repository/`
- `backend/src/main/java/com/sakan/review/service/`
- `backend/src/main/java/com/sakan/review/web/`
- `backend/src/main/resources/db/migration/` for Flyway migrations

The related viewing feature is in `backend/src/main/java/com/sakan/viewing/` (including its domain, dto, repository, service, and web packages). It is not nested beneath `com.sakan.review`.

## Frontend module

The frontend is an Angular application in `frontend/`. Feature code is under `frontend/src/app/features/`, with shared auth and UI under `core/` and `shared/`.

- Reviews: `frontend/src/app/features/reviews/`
- Review model: `frontend/src/app/features/reviews/models/review.model.ts`
- Review submission client: `frontend/src/app/features/reviews/services/review.service.ts`
- Review form: `frontend/src/app/features/reviews/review-form/review-form.component.ts`
- Tenant viewings page: `frontend/src/app/features/viewings/my-viewings/`
- English and Arabic strings: `frontend/public/assets/i18n/en.json` and `frontend/public/assets/i18n/ar.json`

The review prompt is integrated into the existing My Viewings page rather than creating a second viewing page.

## Verification commands

The paths above were inspected using:

```sh
find backend/src/main/java/com/sakan -maxdepth 3 -type d | sort
find frontend/src/app/features/reviews frontend/src/app/features/viewings/my-viewings -maxdepth 3 -type f | sort
git status --short --branch
```

The checked-out SCRUM-277 branch is based on the current `dev` branch. The backend review API lives on the separate SCRUM-270 branch until that branch is merged; SCRUM-277 calls its documented routes and therefore must be integrated with SCRUM-270 before release.
