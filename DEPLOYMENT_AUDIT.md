# VisionMatrix Deployment Audit

Audit date: 2026-12-25

## Verified architecture

- Frontend: static HTML/CSS/JavaScript, not React/Vite.
- Backend: FastAPI/Uvicorn in `backend/main.py`.
- Database: SQLite file `visionmatrix.db`.
- Storage: local `storage/uploads` and `storage/outputs`.
- Git: local repository initialized at commit `8b1b928`; no remotes configured.
- Static Vercel and Render configuration are prepared locally.

## Blockers and decisions

1. The requested Vercel React/Vite assumption does not match the actual static frontend. Static Vercel configuration with a small build script is prepared instead.
2. Production API URL requires `VITE_API_BASE_URL` to be set by Vercel; an unset value falls back to local development.
3. Backend CORS is configurable and production allowlists are required.
4. Backend storage and SQLite are filesystem-local.
5. Render/ephemeral filesystem storage is not appropriate for durable uploads/results.
6. PostgreSQL URL support is present, but no provisioned database or migration has been performed.
7. No GitHub remote is configured.
8. External deployment URLs/accounts cannot be verified without authentication and account access.

## Prepared local configuration

- `.gitignore`
- `.env.example`
- `package.json`/`build-static.js` for static Vercel build
- `vercel.json`
- `render.yaml`

These files are configuration preparation only, not evidence of deployed services.
