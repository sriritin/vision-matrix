# VisionMatrix API Inventory

## Existing routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Health status |
| POST | `/api/analyze` | Image analysis |
| POST | `/api/depixelize` | Upscaling/artifact reduction |
| POST | `/api/restoration` | Restoration/enhancement |
| POST | `/api/degrade` | Controlled degradation |
| POST | `/api/autopsy` | Difference/autopsy metrics |
| POST | `/api/frontier` | Restoration parameter sweep |
| POST | `/api/svd` | Matrix/image SVD |
| GET | `/api/download/{experiment_id}` | Download experiment output |
| GET | `/api/file/{filename}` | Download named output file |
| GET | `/api/experiments` | List experiment records |
| DELETE | `/api/experiments/{experiment_id}` | Delete experiment |
| GET | `/api/dashboard` | Dashboard aggregates |

## Missing syllabus APIs

No implemented `/api/v1/...` syllabus module routes, shared mathematical engine routes, practice/assessment routes, progress routes, or Python-lab routes were found.
