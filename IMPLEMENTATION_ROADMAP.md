# VisionMatrix Linear Algebra Essentials Roadmap

Recommended approach:

1. Keep the existing static frontend and FastAPI stack for the first implementation slices rather than replace it wholesale.
2. Extract a shared backend mathematical engine.
3. Preserve existing `/api` routes and add `/api/v1` module routes as additive APIs.
4. Implement modules and tests incrementally.
5. Integrate frontend pages after stable API contracts exist.
6. Add restricted Python lab and academic persistence only after core calculations are verified.

## Phase order

1. Audit/stabilization and shared contracts.
2. Matrix/vector foundations and numerical verification.
3. Vector spaces and linear transformations/rank-nullity.
4. Linear systems and numerical methods.
5. Eigenvalues/eigenvectors/diagonalization.
6. Theory of equations and reciprocal equations.
7. SVD syllabus studio and existing image integration.
8. Python/NumPy practical lab.
9. Assessment, progress, CO mapping, and persistence.
10. Frontend redesign/integration and final browser/testing pass.
