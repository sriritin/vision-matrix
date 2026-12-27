# VisionMatrix Deployment Report

Last verified: 2026-12-27

## Status summary

| Item | Status |
|---|---|
| GitHub repository URL | https://github.com/sriritin/vision-matrix |
| Vercel website URL | https://visionmatrix.vercel.app |
| Render backend URL | https://visionmatrix-api-wuyo.onrender.com |
| API documentation URL | https://visionmatrix-api-wuyo.onrender.com/docs |
| Health-check URL | https://visionmatrix-api-wuyo.onrender.com/health |
| Database deployment status | Render Postgres `visionmatrix-db-wuyo` (free plan), Alembic migrations applied on start; health reports `database=connected`, `environment=production` |
| File storage status | Database-backed storage (`stored_files` table) selected automatically on PostgreSQL; `/health` reports `storage=ready`, `storage_backend=db`. S3-compatible storage remains available through `S3_*` variables |
| Build status | Vercel static build from GitHub (`npm run build`, output `dist/`) |
| Backend tests | 8 local unit tests passing; 41 public checks passing |

## Architecture

- Frontend: static HTML/CSS/JS in `index.html`, `app.js`, `styles.css`; `build-static.js` copies them to `dist/` and writes `runtime-config.js` from `VITE_API_BASE_URL`. Hosted on Vercel, connected to the GitHub repository.
- Backend: FastAPI in `backend/main.py`, hosted on Render from `render.yaml` (free web service). Start command runs `alembic upgrade head` before `uvicorn`.
- Database: Render Postgres provisioned by the same Blueprint, injected as `DATABASE_URL`.
- Storage: `STORAGE_BACKEND=auto` chooses S3 (when `S3_BUCKET` is set), then the database (when `DATABASE_URL` is not SQLite), then local disk. Result PNGs are stored in `stored_files` and served from the API while the experiment record exists.
- Security: upload size and format checks (JPG, PNG, WebP; verified by Pillow), request size limit, security headers, safe error handler, CORS limited to the Vercel origin pattern, no secrets in the repository.

## Configuration files

- `vercel.json`: framework `null`, install/build commands, output `dist`, SPA rewrite that keeps `runtime-config.js`, security headers, `no-store` for `runtime-config.js`.
- `render.yaml`: web service + free Postgres database, environment variables, health check path `/health`, Blueprint auto-sync.
- `.vercelignore`: limits the Vercel upload to the frontend; the API runs only on Render.
- `alembic.ini`, `migrations/`: `0001_experiments`, `0002_stored_files`.
- `.env.example`: local and production variable template with placeholders only.
- `.python-version`: `3.12.10`; `requirements.txt` with pinned runtime dependencies.

## Public verification results

Run against the live URLs on 2026-12-27: 41 checks, 0 failures.

- Health: `status=ok`, `database=connected`, `storage=ready`, `storage_backend=db`, `environment=production`.
- CORS: Vercel origin and preflight allowed; unknown origin not allowed.
- Uploads: PNG and JPG accepted; text file, corrupt image, empty file rejected (`400`).
- SVD: grayscale and RGB reconstructions, MSE/PSNR/SSIM, compression ratio, singular-value preview, PNG download; invalid ranks rejected (`422`).
- Multiple-rank comparison: ranks `5,20` returned and downloaded; 9 ranks rejected (`422`).
- Tools: restoration, depixelize, degrade, autopsy, frontier all returned `200`.
- History: experiments list, dashboard counts, delete, and `404` on deleted download.
- Frontend: index, runtime config (points to the Render API), app.js, styles.css returned `200` with security headers.

## External actions completed

1. GitHub device login for account `sriritin`; repository `sriritin/vision-matrix` pushed on `main`.
2. Render CLI device login; Blueprint `visionmatrix` created and approved; Postgres and web service deployed.
3. Vercel CLI device login; project `visionmatrix` created under `ssriritin-4904s-projects`, `VITE_API_BASE_URL` set for production, deployed, and connected to the GitHub repository.

## Notes

- Render free services sleep when idle; expect a short cold start on the first request.
- The free Render Postgres plan has provider-side limits; see the Render dashboard for status and expiry. A paid plan or another PostgreSQL provider can be used by changing `DATABASE_URL`.
- Optional S3 object storage: set `S3_BUCKET`, `S3_ENDPOINT_URL`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PREFIX` in Render; images then go to the bucket instead of the database.
- Local development: copy `.env.example` to `.env`, use SQLite and local disk, and run `npm run build` and `uvicorn backend.main:app`.
