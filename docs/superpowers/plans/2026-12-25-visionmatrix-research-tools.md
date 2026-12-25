# VisionMatrix Research Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Extend the existing VisionMatrix app with a degradation simulator, algorithm autopsy, and parameter quality frontier, and open the app locally.

**Architecture:** Preserve the existing vanilla HTML/CSS/JavaScript frontend and FastAPI/SQLite backend. Add focused backend endpoints for the three tools, reuse existing upload and experiment conventions, and add navigation/page/rendering functions in the current frontend rather than introducing a framework migration.

**Tech Stack:** HTML/CSS/JavaScript, FastAPI, NumPy, OpenCV, SciPy, scikit-image, SQLAlchemy/SQLite.

**Spec:** `docs/superpowers/specs/2026-12-23-visionmatrix-3-guided-research-workspace-design.md`

## Global Constraints

- Preserve existing API contracts and database records.
- Keep uploads and generated outputs local.
- Validate every user-controlled parameter on the backend.
- Label derived confidence and no-reference indicators honestly.
- Do not claim unavailable AI functionality.
- Reuse existing upload limits and output storage paths.

## Review Focus

- Invalid/empty uploads must keep the existing 400/413 behavior.
- Degradation strengths must be bounded and not turn invalid input into a successful extreme result.
- Autopsy comparisons must account for dimensions and reference validity.
- Frontier sweeps must not claim a quality score when no valid reference is available.
- Persisted experiment records must not overwrite existing outputs.

---

### Task 1: Add backend degradation and autopsy utilities

**Files:**
- Modify: `backend/main.py`
- Test: `tests/test_research_tools.py`

**Interfaces:**
- Consumes: existing `read_upload`, `save_image`, `Session`, and `Experiment`.
- Produces: `POST /api/degrade` and `POST /api/autopsy` JSON responses with existing download URL conventions.

- [ ] **Step 1: Write failing tests for bounded degradation and dimension-safe autopsy.**
  - Test each supported degradation kind at an extreme valid setting and assert output dimensions remain unchanged.
  - Test an unknown kind and out-of-range strength return 422.
  - Test an autopsy response with a missing/invalid reference is rejected clearly rather than returning fabricated quality metrics.

- [ ] **Step 2: Run `python -m unittest tests/test_research_tools.py -v` and verify failures.**

- [ ] **Step 3: Implement `/api/degrade` with supported kinds `blur`, `gaussian-noise`, `salt-pepper`, and `brightness`, bounded parameters, local PNG output, and experiment persistence.**

- [ ] **Step 4: Implement `/api/autopsy` accepting a processed image and original or explicit reference, returning dimension status, changed-pixel percentage, residual statistics, Laplacian variance, and a difference heatmap download URL.**

- [ ] **Step 5: Run targeted tests and verify pass.**

### Task 2: Add parameter quality frontier

**Files:**
- Modify: `backend/main.py`
- Test: `tests/test_research_tools.py`

**Interfaces:**
- Produces: `POST /api/frontier` JSON with parameter, algorithm, reference-validity status, and bounded sweep points.

- [ ] **Step 1: Add a test that a restoration-strength sweep returns ordered points and records processing time for each valid point.**

- [ ] **Step 2: Run targeted tests and verify the endpoint does not exist yet.**

- [ ] **Step 3: Implement `/api/frontier` for `gaussian` restoration strength across bounded 0.1–5.0 values, with MSE/PSNR/SSIM when the reference dimensions match.**

- [ ] **Step 4: Run targeted tests and verify pass.**

### Task 3: Add frontend navigation and research tool pages

**Files:**
- Modify: `index.html`
- Modify: `app.js`
- Modify: `styles.css`

- [ ] **Step 1: Add sidebar entries for Degradation Simulator, Algorithm Autopsy, and Quality Frontier and ensure routes render.**

- [ ] **Step 2: Add shared file upload/result panels for the three tools and wire requests to `/api/degrade`, `/api/autopsy`, and `/api/frontier`.**

- [ ] **Step 3: Render honest unavailable states for missing references and show a simple text/HTML frontier chart without adding a build dependency.**

- [ ] **Step 4: Add focused responsive styling consistent with the existing dark research shell.**

### Task 4: Verify and open app

**Files:**
- Modify: no source changes expected unless verification exposes defects.

- [ ] **Step 1: Run existing and new backend tests.**

- [ ] **Step 2: Start FastAPI on `127.0.0.1:8000` and static frontend on `127.0.0.1:5500`.**

- [ ] **Step 3: Verify `/api/health`, frontend HTTP response, and key tool route availability.**

- [ ] **Step 4: Report the running URLs and any features not yet implemented in this slice.
