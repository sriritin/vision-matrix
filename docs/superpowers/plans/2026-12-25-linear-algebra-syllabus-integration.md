# Linear Algebra Essentials Syllabus Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the existing VisionMatrix application into a verified Linear Algebra Essentials learning and computation platform covering Modules 1–10 and CO1–CO5.

**Architecture:** Preserve the existing static frontend, FastAPI, SQLite, and image/SVD functionality. Extract reusable mathematical services behind additive `/api/v1` routes, keep legacy `/api` routes compatible, and integrate module workspaces after backend contracts are tested.

**Tech Stack:** Existing HTML/CSS/JavaScript, FastAPI/Pydantic, NumPy/SciPy, SymPy, SQLAlchemy/SQLite, and OpenCV/scikit-image. Keep the static frontend unless React migration becomes an explicitly approved subsequent decision.

**Spec:** Attached "Complete Syllabus Integration Master Prompt" and current workspace baseline.

## Global Constraints

- Inspect and preserve existing functionality, database records, upload/storage files, and legacy API contracts.
- Never replace calculations with hardcoded or random results.
- Use scale-aware tolerances and never report failed verification as success.
- Do not execute unrestricted code in the FastAPI process.
- Keep all core computation local.
- Additive `/api/v1` routes must not break existing `/api` routes.
- Add tests for singular, inconsistent, underdetermined, complex-root, reciprocal, convergence, and invalid-input cases.
- SymPy and Matplotlib must be manifest dependencies; Pytest may be adopted or unittest remains the project's test framework if documented consistently.

## Review Focus

- Non-square, incompatible-dimension, singular, or ill-conditioned matrices must produce explicit errors or documented numerical limitations.
- Iterative solvers must not present non-converged iterations as solutions.
- Reciprocal equations must not apply `y = x + 1/x` blindly to unsupported degrees/classes.
- Mismatched image/reference dimensions must make reference metrics unavailable.
- Restricted Python lab output, timeout, memory, and filesystem/network restrictions must be verified.
- Existing experiment records and output files must survive every migration.

---

## Task 1: Stabilize audit and shared contracts

**Files:**
- Create: `backend/schemas.py`, `backend/math_validation.py`, `backend/math_verification.py`
- Modify: `requirements.txt`
- Test: `tests/test_math_contracts.py`

- [ ] **Step 1:** Add failing tests for rectangular vector parsing, finite-number validation, compatible dimensions, scale-aware tolerance, and verification failure reporting.
- [ ] **Step 2:** Run tests and confirm the missing shared contract functions fail.
- [ ] **Step 3:** Implement Pydantic/request-neutral parsing and scale-aware verification helpers in the exact new modules.
- [ ] **Step 4:** Add SymPy and Matplotlib to `requirements.txt`.
- [ ] **Step 5:** Run the focused tests and full existing suite.

**Interfaces:** `parse_matrix`, `parse_vector`, `scale_tolerance`, and `verification_result` are consumed by later math tasks; route schemas remain thin wrappers.

## Task 2: Foundations and vectors

**Files:**
- Create: `backend/services/foundation_service.py`
- Modify: `backend/main.py`
- Test: `tests/test_foundation_service.py`

- [ ] **Step 1:** Test scalar operations/zero division, vector add/subtract/scalar multiply/dot/magnitude/unit/distance/projection/cross (3D only), and incompatible dimensions.
- [ ] **Step 2:** Implement `backend/services/foundation_service.py` pure functions and additive `/api/v1/foundations/*` routes.
- [ ] **Step 3:** Run focused tests and full suite.

## Task 3: Vector spaces, basis and dimension

**Files:**
- Create: `backend/services/vector_space_service.py`
- Test: `tests/test_vector_space_service.py`

- [ ] **Step 1:** Test linear combination, independence/dependence, rank, basis extraction, dimension, span, and incompatible dimensions.
- [ ] **Step 2:** Implement deterministic NumPy rank/basis analysis with documented tolerance.
- [ ] **Step 3:** Add `/api/v1/vectors/*` routes and tests.

## Task 4: Matrices, determinants and inverses

**Files:**
- Create: `backend/services/matrix_service.py`
- Modify: `backend/main.py`
- Test: `tests/test_matrix_service.py`

- [ ] **Step 1:** Test add/subtract/multiply/scalar/transpose/trace/power, determinant expansion and elimination agree, inverse adjoint and Gauss-Jordan agree, and singular matrices fail.
- [ ] **Step 2:** Implement shared matrix functions and verification `A @ A^-1 ~= I`.
- [ ] **Step 3:** Add `/api/v1/matrices/*` routes and run suites.

## Task 5: Linear transformations and rank-nullity

**Files:**
- Create: `backend/services/transformation_service.py`
- Test: `tests/test_transformation_service.py`

- [ ] **Step 1:** Test addition/homogeneity, supported transformations, null/column spaces, rank/nullity, and rank-nullity identity.
- [ ] **Step 2:** Implement pure transformation/null/range services and routes.
- [ ] **Step 3:** Run focused and full tests.

## Task 6: Linear systems and numerical methods

**Files:**
- Create: `backend/services/linear_system_service.py`, `backend/services/iterative_solver_service.py`
- Test: `tests/test_linear_system_service.py`, `tests/test_iterative_solver_service.py`

- [ ] **Step 1:** Test Gaussian/Gauss-Jordan/LU, unique/infinite/no-solution classification, pivoted LU residual, Jacobi/Gauss-Seidel convergence/non-convergence, and residuals.
- [ ] **Step 2:** Implement direct and iterative services with pivoting and convergence status.
- [ ] **Step 3:** Add `/api/v1/linear-systems/*` and `/api/v1/numerical-methods/*` routes.
- [ ] **Step 4:** Run both suites and full suite.

## Task 7: Eigenvalues and diagonalization

**Files:**
- Create: `backend/services/eigen_service.py`
- Test: `tests/test_eigen_service.py`

- [ ] **Step 1:** Test eigenpairs, eigenspaces, multiplicities, diagonalizable/non-diagonalizable cases, P/D verification, and defective matrices.
- [ ] **Step 2:** Implement eigen/diagonalization services and routes.
- [ ] **Step 3:** Run suites.

## Task 8: Theory of equations I

**Files:**
- Create: `backend/services/theory_of_equations_service.py`
- Test: `tests/test_theory_of_equations_service.py`

- [ ] **Step 1:** Test SymPy surd simplification/rationalization, polynomial roots/multiplicity, AP/GP/HP root construction, Vieta relationships, and symmetric functions.
- [ ] **Step 2:** Implement symbolic/numerical service and `/api/v1/theory-of-equations/roots/*` routes.
- [ ] **Step 3:** Run suites.

## Task 9: Theory of equations II and reciprocal equations

**Files:**
- Create: `backend/services/equation_transformation_service.py`, `backend/services/reciprocal_equation_service.py`
- Test: `tests/test_equation_transformation_service.py`, `tests/test_reciprocal_equation_service.py`

- [ ] **Step 1:** Test equation formation, complex/conjugate roots, negation/scaling/shifting/reciprocal transformations, reciprocal/anti-reciprocal detection, supported substitutions, and root verification.
- [ ] **Step 2:** Implement both services and routes.
- [ ] **Step 3:** Run suites.

## Task 10: SVD syllabus studio

**Files:**
- Create/modify: `backend/services/svd_service.py`, `backend/main.py`
- Test: `tests/test_syllabus_svd_service.py`

- [ ] **Step 1:** Test full/reduced SVD, rank-K reconstruction, energy, Frobenius error, caching, image grayscale/RGB metrics, and infinite PSNR for exact/zero-MSE reconstruction.
- [ ] **Step 2:** Integrate shared SVD service with existing route where practical and add `/api/v1/svd/*` routes.
- [ ] **Step 3:** Run suites and verify legacy `/api/svd` remains compatible.

## Task 11: Database and academic persistence

**Files:**
- Create: migrations or safe additive SQLAlchemy models for modules/topics/progress/practice/attempts/calculation history/saved matrices/equations
- Test: `tests/test_academic_database.py`

- [ ] **Step 1:** Test additive schema creation, existing experiment records remain readable, progress relationships, and export.
- [ ] **Step 2:** Implement safe migrations/defaults and `/api/v1/progress` plus assessment routes.
- [ ] **Step 3:** Run migration and full suite.

## Task 12: Restricted Python/NumPy practical lab

**Files:**
- Create: `backend/services/python_lab_service.py`
- Test: `tests/test_python_lab_service.py`

- [ ] **Step 1:** Test ready examples for all ten modules and subprocess timeout/memory/output limits.
- [ ] **Step 2:** Implement allowlisted educational execution in a separate subprocess with timeout/resource and filesystem/network restrictions; clearly label it not a complete security sandbox.
- [ ] **Step 3:** Run tests and never execute user code in the FastAPI process.

## Task 13: Frontend module integration

**Files:**
- Modify: `index.html`, `app.js`, `styles.css`
- Test: browser automation/manual checklist

- [ ] **Step 1:** Replace/extend the Mathematical Lab placeholder curriculum with actual module routes/workspaces backed by tested APIs.
- [ ] **Step 2:** Add accessible matrix/vector input, step panels, real graphs/results, loading/error states, practice/assessment, and CO views.
- [ ] **Step 3:** Verify all navigation and each integrated calculator in a browser.

## Task 14: Assessment and CO mapping

**Files:**
- Create: frontend academic center and backend practice/assessment services
- Test: `tests/test_assessment_service.py`

- [ ] **Step 1:** Test valid templates and answer-key verification; reject fabricated/invalid questions.
- [ ] **Step 2:** Implement module practice, quizzes, viva, progress weak-topic recommendations, and CO1–CO5 coverage.
- [ ] **Step 3:** Run suite and browser-check.

## Task 15: Documentation and final verification

**Files:**
- Create/update: `README.md`, `COURSE_SYLLABUS_MAPPING.md`, `MODULE_IMPLEMENTATION_STATUS.md`, `MATHEMATICAL_ALGORITHMS.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `TEST_REPORT.md`, `INSTALLATION_GUIDE.md`, `USER_GUIDE.md`, `VIVA_PREPARATION.md`

- [ ] **Step 1:** Generate syllabus-topic coverage and implementation/test/CO mapping; do not mark unverified features complete.
- [ ] **Step 2:** Run backend tests, startup/API health, static frontend serving, and available browser checks.
- [ ] **Step 3:** Record Windows commands, URLs, and remaining limitations.

## Execution handoff

This plan should be executed as one native or subagent-driven implementation program in phase order. The static frontend should remain unless React migration is separately approved.

Plan complete and saved to `docs/superpowers/plans/2026-12-25-linear-algebra-syllabus-integration.md`.

Please review it. This plan captures the audit and syllabus scope; no implementation has started.
