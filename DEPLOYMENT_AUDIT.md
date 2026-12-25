# VisionMatrix Deployment Audit

Audit date: 2026-12-25

## Verified architecture

- Frontend: static HTML/CSS/JavaScript, not React/Vite.
- Backend: FastAPI/Uvicorn in `backend/main.py`.
- Database: SQLite file `visionmatrix.db`.
- Storage: local `storage/uploads` and `storage/outputs`.
- Git: no `.git` directory exists in the workspace.
- No existing Vercel/Render/GitHub deployment configuration.

## Blockers and decisions

1. The requested Vercel React/Vite assumption does not match the actual static frontend. Static Vercel configuration with a small build script is prepared instead.
2. `app.js` uses a hardcoded localhost API URL.
3. Backend CORS is unrestricted.
4. Backend storage and SQLite are filesystem-local.
5. Render/ephemeral filesystem storage is not appropriate for durable uploads/results.
6. PostgreSQL support is not yet implemented.
7. No Git repository/remotes exist locally.
8. External deployment URLs/accounts cannot be verified without authentication and account access.

## Prepared local configuration

- `.gitignore`
- `.env.example`
- `package.json`/`build-static.js` for static Vercel build
- `vercel.json`
- `render.yaml`

These files are configuration preparation only, not evidence of deployed services.
