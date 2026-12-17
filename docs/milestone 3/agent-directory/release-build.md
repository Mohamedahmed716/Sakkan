# Milestone 3 Release Build Verification — Agent Directory (`SCRUM-292`)

## Frontend Production Build

Verified locally in `frontend/`:

```bash
npm run lint
npm test -- --watch=false
npm run build -- --configuration production
```

- `npm run lint`: passed (`All files pass linting.`).
- `npm test -- --watch=false`: passed (`58` test files, `350` tests).
- `npm run build -- --configuration production`: passed (output under `frontend/dist/`).

## Full-Stack Executable Build (`milestone_3`)

To package and run the full executable Milestone 3 stack (PostgreSQL + PostGIS, Spring Boot API, and Nginx-served Angular production bundle):

```bash
cd backend && mvn -B package
docker compose up --build -d
```

Note: Docker Desktop was not running in the local verification environment, so the full-stack Docker Compose container startup and live Playwright browser run (`npm run e2e`) were not executed locally and run in CI / Docker environments.
