# VisionMatrix Deployment Status

Last verified: 2026-12-27

## Live URLs

| Item | URL |
|---|---|
| Website (Vercel) | https://visionmatrix.vercel.app |
| Backend API (Render) | https://visionmatrix-api-wuyo.onrender.com |
| Health check | https://visionmatrix-api-wuyo.onrender.com/health |
| API docs (Swagger) | https://visionmatrix-api-wuyo.onrender.com/docs |
| GitHub repository | https://github.com/sriritin/vision-matrix |
| Render dashboard (service) | https://dashboard.render.com/web/srv-dcoco6sipgvc73f20430 |
| Render dashboard (blueprint) | https://dashboard.render.com/blueprint/exs-dcocnhivcj2c7383legg |

## Deployment state

- GitHub: `main` branch pushed; HEAD is the latest commit in this repository.
- Vercel: static frontend at `https://visionmatrix.vercel.app`, connected to the GitHub repository. Production env var `VITE_API_BASE_URL=https://visionmatrix-api-wuyo.onrender.com`; the build writes it to `runtime-config.js`.
- Render: Blueprint `visionmatrix` applied from `render.yaml`. It created:
  - Web service `visionmatrix-api-wuyo` (free plan, Oregon), build `pip install -r requirements.txt`, start `alembic upgrade head && uvicorn backend.main:app --host 0.0.0.0 --port $PORT`.
  - Postgres `visionmatrix-db-wuyo` (free plan), connected to the service through `DATABASE_URL` (`fromDatabase`).
- Database: PostgreSQL with Alembic migrations `0001_experiments` and `0002_stored_files`.
- Image storage: `STORAGE_BACKEND=auto` with a Postgres `DATABASE_URL` selects database-backed storage (`stored_files` table), so result images survive restarts and redeploys. S3-compatible storage is still supported: set `S3_BUCKET` and related variables to use a bucket instead.
- CORS: `CORS_ORIGIN_REGEX=https://.*\.vercel\.app` allows the Vercel site and preview URLs.

## Environment variables

| Service | Variable | Value / source |
|---|---|---|
| Render | `DATABASE_URL` | From Render Postgres `visionmatrix-db-wuyo` |
| Render | `ENVIRONMENT` | `production` |
| Render | `PYTHON_VERSION` | `3.12.10` |
| Render | `CORS_ORIGIN_REGEX` | `https://.*\.vercel\.app` |
| Render | `STORAGE_BACKEND` | `auto` |
| Render | `STORAGE_PATH` | `./storage` |
| Render | `MAX_UPLOAD_SIZE` | `26214400` (25 MB) |
| Render (optional) | `S3_BUCKET`, `S3_ENDPOINT_URL`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PREFIX` | Set in the Render dashboard to use object storage |
| Vercel | `VITE_API_BASE_URL` | `https://visionmatrix-api-wuyo.onrender.com` (production, config type) |

Local development uses `.env.example` as the template. Never commit real values or `.env`.

## Verification (public URLs, 2026-12-27)

- `GET /health` returns `200`: `status=ok`, `database=connected`, `storage=ready`, `storage_backend=db`, `environment=production`.
- CORS allows `https://visionmatrix.vercel.app`, allows preflight `POST /api/svd`, and sends no allow-origin header for other origins.
- Upload and analyze: PNG and JPG accepted; plain text, corrupt PNG, and empty file rejected with `400`.
- SVD grayscale and RGB: metrics (MSE, PSNR, SSIM, compression ratio), singular-value preview, and PNG download verified.
- Rank comparison (`/api/svd/compare`, ranks `5,20`): both results downloadable; more than 8 ranks rejected with `422`.
- Restoration, depixelize, degrade, autopsy, and frontier endpoints return `200`.
- Experiments list, dashboard, delete experiment, and `404` after delete verified.
- Frontend: `/`, `/runtime-config.js` (contains the Render URL, `no-store`), `/app.js`, and `/styles.css` return `200` with `X-Content-Type-Options: nosniff`.
- Total: 41 public checks, 0 failures. Test records were deleted after the run.

## Notes and limits

- Render free web services sleep after inactivity; the first request after a pause can take some seconds.
- The Render free Postgres instance has Render-side limits; check the Render dashboard for its status and expiry. For long-term or larger use, upgrade the database or point `DATABASE_URL` to another PostgreSQL provider.
- For large image volume or object storage, set the S3 variables in Render.
- To use a custom domain, set `CORS_ORIGINS=https://your-domain` on Render and update `VITE_API_BASE_URL` if the API domain changes.

## Remaining user actions

None required for the public app to work. Optional: custom domain, S3 bucket, paid database plan.
