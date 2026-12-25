# VisionMatrix Project Audit

Audit date: 2026-12-25

## Architecture

- Static HTML/CSS/JavaScript frontend.
- FastAPI backend in `backend/main.py`.
- SQLite database `visionmatrix.db`.
- Local image storage under `storage/uploads` and `storage/output`.
- Python virtual environment in `.venv`.

## Verified baseline

- 8 backend unit tests pass under `python -m unittest discover -s tests -v`.
- SQLite has one `experiments` table and 10 existing experiment records at audit time.
- Existing health, upload, restoration, SVD, experiment, dashboard, degradation, autopsy, and frontier routes are present.
- Existing image/SVD/restoration functionality is preserved and should be integrated rather than replaced.

## Syllabus implementation status

| Area | Status | Evidence |
|---|---|---|
| Foundations and vectors | Missing | No backend vectors endpoint or complete vector calculator |
| Vector spaces/basis/dimension | Missing | No backend implementation |
| Matrices/determinants/inverses | Placeholder | Frontend 3×3 determinant calculation only; no backend/shared engine |
| Linear transformations/rank-nullity | Missing | No actual module |
| Linear systems/numerical methods | Missing | No shared solver API |
| Eigenvalues/eigenvectors | Missing | No eigen module |
| Theory of equations I | Missing | No surd/polynomial/Vieta implementation |
| Theory of equations II | Missing | No formation/transformation implementation |
| Reciprocal equations | Missing | No reciprocal solver |
| SVD | Partial | Existing image SVD route and studio, not a complete syllabus SVD/education module |
| Python/NumPy lab | Missing | No restricted code execution or module practicals |
| Assessments/progress/CO mapping | Missing | No models/routes/UI |

## Frontend findings

- The application is vanilla JavaScript rather than React/Vite.
- Navigation and image/research tools are implemented.
- The Mathematical Lab lists ten modules and calculates a 3×3 determinant in browser JavaScript.
- Several navigation pages are empty/placeholder workspaces.
- No ten-module backend calculator navigation, LaTeX renderer, persistent module progress, or assessment system.

## Backend findings

- Routes are currently flat under `/api`, not organized under `/api/v1/<module>`.
- Existing route contracts should be preserved; additive versioned routes are preferred.
- `backend/main.py` is monolithic and combines HTTP handlers and some reusable functions.
- Shared numerical validation, verification, and step-generation services do not exist.
- Existing database model only covers experiments.

## Dependencies

The active virtual environment is missing:

- SymPy
- Matplotlib
- Pytest

The manifest also lacks SymPy and Matplotlib.

## Preservation requirements

- Preserve the existing experiment table and records.
- Preserve existing `/api` contracts where practical.
- Preserve existing SVD/restoration/upload/storage behavior.
- Preserve `storage/` contents and existing database.
- Do not reset or replace `visionmatrix.db`.

## Main risks

- Academic claims may be overstated because the syllabus modules are mostly absent.
- Browser-side determinant code is insufficient for the requested verification and shared-engine architecture.
- Migrating to React before stabilizing APIs would expand risk without necessary benefit.
- Secure restricted Python execution requires a separate subprocess/restriction design and must not execute in the FastAPI process.
