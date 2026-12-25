# VisionMatrix 4.5 Full Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert the existing VisionMatrix application into a staged 4.5 computational-science and research platform without duplicating or destroying current functionality.

**Architecture:** Keep the existing vanilla frontend/FastAPI/SQLite application until a framework migration is justified. Add modular backend service/route packages around existing services, preserve existing API contracts, and add frontend pages incrementally. Treat the 4.5 pack, premium UI pack, and academic validation pack as three coordinated workstreams, delivered behind phase gates.

**Tech Stack:** Existing HTML/CSS/JavaScript, FastAPI, NumPy, SciPy, SymPy if already available, OpenCV, scikit-image, SQLAlchemy/SQLite; Three.js may be introduced only for the 3D phase.

**Spec:** Pasted VisionMatrix 4.5 Advanced Upgrade Collection (attached 1084-line prompt), the existing [VisionMatrix 3.0 guided research workspace design](../../specs/2026-12-23-visionmatrix-3-guided-research-workspace-design.md), and the current workspace.

## Global Constraints

- Preserve existing database records, working API contracts, SVD engine, image-processing functionality, frontend routes, experiment history, and dataset catalogue.
- Do not create a separate application or three separate versions.
- Keep processing local-first and avoid required cloud APIs, keys, or model downloads.
- Never fabricate scientific explanations, citations, provenance findings, hardware metrics, or experimental results.
- Generated AI suggestions must be distinguishable from deterministic calculations.
- Validate file inputs and every user-controlled parameter.
- Prevent memory exhaustion, bound concurrency, and make long jobs cancellable or retryable where supported.
- Production frontend build is not applicable unless the static frontend is migrated; validate with static serving and browser automation.

## Review Focus

- Matrix and numerical APIs must reject malformed dimensions, singularity assumptions, and non-convergent iterations without presenting invalid results as solutions.
- Pipeline nodes must verify compatible representations and dimensions before execution.
- Reference metrics must be unavailable when references or dimensions are invalid.
- Dataset checks must not invent paired ground truth or independent samples.
- Task cancellation must stop/reconcile queued or running work rather than reporting success.
- Restored or exported files must correspond to the recorded experiment and must not overwrite prior outputs.

---

## Delivery sequencing

This is intentionally a multi-phase program rather than one shallow feature sprint.

1. Stabilize and audit.
2. Add mathematical computing and formula/code exploration.
3. Add reusable pipelines and auto-experimentation.
4. Add frequency, forensics, dataset intelligence, advanced comparison, versioning, and performance/task systems.
5. Add assistant, knowledge/paper workspace, and 3D studio.
6. Apply premium UI/UX and academic research framework.

## Phase 0 — Audit and baseline

### Task 1: Audit 4.0 implementation

**Files:**
- Create: `PROJECT_AUDIT.md`, `EXISTING_FEATURES.md`, `IMPLEMENTATION_ROADMAP.md`, `API_INVENTORY.md`
- Inspect: `backend/main.py`, `app.js`, `index.html`, `styles.css`, `tests/`, `visionmatrix.db`, `storage/`, `requirements.txt`

- [ ] **Step 1:** Run existing backend tests and record baseline failures.
- [ ] **Step 2:** Start the app and inventory working, partial, placeholder, broken, missing, and redesign-needed routes/pages.
- [ ] **Step 3:** Inventory existing endpoints, request fields, response fields, database tables/columns, and storage conventions.
- [ ] **Step 4:** Record compatibility constraints and preservation targets for SVD, restoration, uploads, experiments, and datasets.
- [ ] **Step 5:** Split the full program into independently executable phase plans and stop before implementation.

**Exit gate:** Audit documents agree with the running app; no existing database records are deleted.

## Phase 1 — Mathematical computing and learning

### Task 2: Modularize matrix/numerical services

**Files:**
- Create: `backend/services/math_service.py`, `backend/services/numerical_methods_service.py`
- Modify: `backend/main.py`
- Test: `tests/test_math_services.py`

- [ ] **Step 1:** Add tests for QR, Cholesky, condition number, norms, pseudoinverse, least squares, numerical rank, and PCA.
- [ ] **Step 2:** Implement only operations covered by passing tests, with explicit assumptions and 422 responses for invalid inputs.
- [ ] **Step 3:** Run the focused suite and full backend suite.

**Interfaces:** Pure functions consume matrices/vectors and return values plus assumptions, intermediate steps, and numerical diagnostics; routes remain additive.

### Task 3: Add numerical root/convergence methods

**Files:**
- Create: `backend/services/root_solver_service.py`
- Modify: `backend/main.py`
- Test: `tests/test_root_solver_service.py`

- [ ] **Step 1:** Test bisection, secant, Newton-Raphson, fixed-point, residuals, convergence, and non-convergence behavior.
- [ ] **Step 2:** Implement bounded iteration methods with divergence/non-convergence states.
- [ ] **Step 3:** Run focused and full suites.

### Task 4: Formula-to-code explorer

**Files:**
- Create: `backend/services/formula_code_service.py`
- Modify: `app.js`, `index.html`, `styles.css`
- Test: `tests/test_formula_code_service.py`

- [ ] **Step 1:** Test that every exposed formula example has matching implemented Python code and pinned example output.
- [ ] **Step 2:** Add backend catalog/compute endpoints and a frontend formula/implementation/result view.
- [ ] **Step 3:** Verify supported examples and browser navigation.

## Phase 2 — Pipelines and auto-experimentation

### Task 5: Structured pipeline model and validator

**Files:**
- Create: `backend/services/pipeline_service.py`
- Test: `tests/test_pipeline_service.py`

- [ ] **Step 1:** Test DAG validation, duplicate nodes, unknown algorithms, incompatible representations, cycles, and bounded depth.
- [ ] **Step 2:** Implement structured pipeline parsing and compatibility validation without arbitrary code execution.
- [ ] **Step 3:** Run focused and full suites.

### Task 6: Pipeline execution and frontend playground

**Files:**
- Modify: `backend/main.py`
- Modify: `app.js`, `index.html`, `styles.css`
- Test: `tests/test_pipeline_api.py`

- [ ] **Step 1:** Test execution preview, intermediate outputs, cancellation, save/load/duplicate, and incompatible-node rejection.
- [ ] **Step 2:** Implement additive pipeline APIs and a visual/add-remove/reorder node workspace.
- [ ] **Step 3:** Browser-test the actual pipeline against a real image.

### Task 7: Smart auto-experiment engine

**Files:**
- Create: `backend/services/experiment_search_service.py`
- Modify: `backend/main.py`
- Test: `tests/test_experiment_search_service.py`

- [ ] **Step 1:** Test parameter cartesian/grid/range search, objective handling, failure records, and cancellation.
- [ ] **Step 2:** Implement bounded queues and persisted reproducible configurations.
- [ ] **Step 3:** Verify ranks/denoise/deblur searches produce honest objective-ranked results.

## Phase 3 — Image science and research data

### Task 8: Frequency domain lab

**Files:**
- Create: `backend/services/frequency_service.py`
- Modify: `backend/main.py`, frontend
- Test: `tests/test_frequency_service.py`

- [ ] **Step 1:** Test FFT, inverse FFT, centering, low/high/band pass/reject, and Gaussian/Butterworth masks.
- [ ] **Step 2:** Implement correct complex-data handling and downloadable preview data.
- [ ] **Step 3:** Browser-test spectrum/mask/reconstruction views.

### Task 9: Advanced comparison

**Files:**
- Create: `backend/services/comparison_service.py`
- Modify: frontend
- Test: `tests/test_comparison_service.py`

- [ ] **Step 1:** Test region metrics, mismatched dimensions, histogram/edge/frequency outputs, and heatmaps.
- [ ] **Step 2:** Implement synchronized image comparison and regional metrics.
- [ ] **Step 3:** Browser-test split slider, zoom/pan, and region selection.

### Task 10: Forensics and dataset intelligence

**Files:**
- Create: `backend/services/forensics_service.py`, `backend/services/dataset_intelligence_service.py`
- Modify: backend/frontend
- Test: `tests/test_forensics_service.py`, `tests/test_dataset_intelligence_service.py`

- [ ] **Step 1:** Test metadata, perceptual duplicate detection, dataset distributions, corruption detection, and pairing validation.
- [ ] **Step 2:** Implement indicators with explicit "not provenance" limitations.
- [ ] **Step 3:** Verify dataset reports and previews against fixtures.

## Phase 4 — Reproducibility and operations

### Task 11: Experiment versioning

**Files:**
- Create migration/model changes and `backend/services/experiment_version_service.py`
- Test: `tests/test_experiment_versions.py`

- [ ] **Step 1:** Test version creation, input hashing, restore, duplicate, metadata export, and non-overwriting output IDs.
- [ ] **Step 2:** Implement additive version tables/relationships or safe nullable columns, preserving existing records.
- [ ] **Step 3:** Run migration and full suites.

### Task 12: Task center and performance center

**Files:**
- Create: `backend/services/task_service.py`, `backend/services/performance_service.py`
- Modify: backend/frontend
- Test: `tests/test_task_service.py`, `tests/test_performance_service.py`

- [ ] **Step 1:** Test status/timestamps/failure/retry/cancellation and unavailable CPU/GPU/memory states.
- [ ] **Step 2:** Implement bounded local job tracking and real measured metrics only.
- [ ] **Step 3:** Browser-test task center and performance states.

## Phase 5 — Assistant, knowledge, papers, 3D

### Task 13: Deterministic research assistant

**Files:**
- Create: `backend/services/research_assistant_service.py`
- Modify: backend/frontend
- Test: `tests/test_research_assistant_service.py`

- [ ] **Step 1:** Test context-aware algorithm/formula/experiment explanations and viva/practice output.
- [ ] **Step 2:** Implement deterministic engine; optional local model support remains off unless explicitly configured.
- [ ] **Step 3:** Verify no result is fabricated and suggestions are labeled.

### Task 14: Research knowledge/paper workspace

**Files:**
- Create migration/models/services for notes/papers
- Modify frontend
- Test: `tests/test_research_workspace.py`

- [ ] **Step 1:** Test local Markdown notes, tags/search, paper metadata, BibTeX import, links, export, and non-fabrication.
- [ ] **Step 2:** Implement additive storage and workspace UI.
- [ ] **Step 3:** Browser-test create/search/link/export flows.

### Task 15: 3D mathematical studio

**Files:**
- Create frontend 3D module and light backend calculation endpoints
- Test: browser/manual performance checks and backend math tests

- [ ] **Step 1:** Identify supported compatible WebGL library and test one 3D vector/eigenvector scene.
- [ ] **Step 2:** Implement bounded 3D vectors, axes/grid, projections, and transformations.
- [ ] **Step 3:** Verify responsiveness and controls.

## Phase 6 — Premium UI and academic framework

### Task 16: Premium shell and command palette

**Files:**
- Modify: `index.html`, `app.js`, `styles.css`
- Test: browser automation

- [ ] **Step 1:** Test navigation, Ctrl+K actions, breadcrumbs/search/recent pages, responsive layouts, keyboard and reduced motion.
- [ ] **Step 2:** Apply dark premium shell while preserving routes and functionality.
- [ ] **Step 3:** Capture screenshots and fix layout/accessibility failures.

### Task 17: Academic experiment/report framework

**Files:**
- Create: backend academic models/services
- Modify: frontend report UI
- Test: `tests/test_academic_framework.py`

- [ ] **Step 1:** Test research question/objective/hypothesis/metrics/results/limitations/conclusion fields and reproducibility metadata.
- [ ] **Step 2:** Implement structured studies/comparisons/statistical summaries and report templates.
- [ ] **Step 3:** Verify reports contain only stored/calculated data and methodology/limitations.

### Task 18: Documentation and final delivery

**Files:**
- Create/update: `ADVANCED_UPGRADE_REPORT.md`, `ALGORITHM_PLAYGROUND_GUIDE.md`, `RESEARCH_ASSISTANT_GUIDE.md`, `ADVANCED_MATHEMATICS_GUIDE.md`, `FREQUENCY_LAB_GUIDE.md`, `DATASET_INTELLIGENCE_GUIDE.md`, `EXPERIMENT_VERSIONING_GUIDE.md`, `PERFORMANCE_CENTER_GUIDE.md`, `NEW_API_DOCUMENTATION.md`, `ADVANCED_TEST_REPORT.md`

- [ ] **Step 1:** Document implementation, locations, algorithms/APIs, tests, and limitations; never mark placeholders complete.
- [ ] **Step 2:** Run full backend suite and browser validation.
- [ ] **Step 3:** Record known gaps and final evidence.

## Execution handoff

Full 4.5 upgrade, premium UI, and academic framework are best executed as separate plans/phases; this master plan is the review roadmap. Once the audit is approved, create a phase-specific plan for Phase 1 and then proceed one phase at a time.

Plan complete and saved to `docs/superpowers/plans/2026-12-25-visionmatrix-45-full-upgrade.md`.

Please review the plan. It captures the requested scope, with implementation deliberately phased rather than estimated as one shallow feature sprint.
