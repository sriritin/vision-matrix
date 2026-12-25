# VisionMatrix 3.0 Guided Research Workspace

## Intent

VisionMatrix should help students and researchers understand image processing by connecting an uploaded image, a visible algorithm result, the mathematical reasoning behind it, and measurable quality data in one repeatable workflow.

The current vanilla frontend and FastAPI backend already support image analysis, restoration, SVD reconstruction, depixelization, experiment persistence, and history. This design extends that foundation instead of migrating frameworks immediately.

## Goals

- Make the primary workflow understandable: upload → analyze → choose operation → process → compare → explain → save.
- Serve two audiences through one product: a guided learning view and an advanced research view.
- Turn existing placeholder navigation items into useful, honest capabilities.
- Make SVD compression the showcase educational feature.
- Preserve reproducibility through saved parameters, metrics, notes, and experiment metadata.
- Keep unsupported AI functionality clearly labeled as optional and unavailable until a local model is configured.

## Non-goals

- Claiming that interpolation or classical restoration recovers information absent from the source image.
- Automatically downloading or redistributing datasets or model weights.
- Replacing the current backend with React/Vite before the product workflow is validated.
- Building a production multi-user account system in this iteration.

## Anti-goals

- A dashboard full of statistics without a clear next action.
- Placeholder pages that imply functionality the backend does not provide.
- Unexplained quality scores or AI output presented as objectively correct.
- Destructive processing that loses the original image or experiment settings.

## Chosen approach

The chosen approach is a Guided Research Workspace: a single experiment-oriented flow is the default, while advanced labs remain available for deeper investigation. The existing HTML/CSS/JavaScript frontend and FastAPI/NumPy/OpenCV backend remain the implementation base.

Alternative approaches considered:

1. A full multi-lab platform would cover more features but would leave too many shallow or disconnected modules.
2. An SVD-only teaching product would make the mathematics excellent but would not fulfill VisionMatrix’s broader restoration and analysis purpose.

## User experience

### Default workspace

The dashboard becomes a clear starting point with a recent experiment list, primary `New experiment` action, capability cards, and system/model status. A new experiment opens the guided workspace rather than requiring the user to guess which sidebar page to visit.

### Guided experiment flow

1. Upload JPG, PNG, or WebP and show dimensions, format, brightness, contrast, sharpness, noise estimate, and blur estimate.
2. Recommend suitable presets based on those measurements, while allowing manual selection.
3. Let the user configure the selected operation with safe ranges and an explanation of each parameter.
4. Show the original and processed image in split-view, overlay, side-by-side, zoom, and pixel-inspection modes.
5. Display operation-specific metrics: MSE, PSNR, SSIM, processing time, compression ratio or estimated storage cost, and SVD energy retention where applicable.
6. Add an explanation panel with plain-language steps, the relevant formula, and a limitation note.
7. Let the user name the experiment, add notes, save it, download the output, or create a comparison from multiple saved results.

### Learning and research modes

Learning mode emphasizes explanations, formulas, visual charts, recommended presets, and definitions. Research mode emphasizes parameter control, raw metrics, repeatability, benchmark tables, and exportable reports. Both modes use the same backend records and outputs.

### SVD showcase

The SVD workspace includes a rank slider, grayscale/RGB mode, singular-value chart, cumulative energy-retention chart, reconstruction preview, storage-cost estimate, Frobenius error, PSNR, SSIM, and a rank comparison table. Users can run several ranks and retain them as one named study.

## Feature additions

- Unified experiment state shared by analysis, processing, preview, metrics, and save actions.
- Metric utilities with explicit reference-image rules and unavailable-state labels when a ground-truth image is not present.
- Histogram, edge-map, segmentation, and frequency-domain views as analysis tabs.
- Benchmark mode for running compatible algorithms on one source image and comparing time and quality metrics.
- Report generation in a portable HTML format first, with PDF as a later extension.
- Experiment metadata for title, notes, source filename, algorithm, parameters, metrics, timestamps, and output location.
- Honest AI enhancement status: configured local models can appear as available; otherwise the interface offers classical fallbacks without implying AI processing.
- Responsive layout and accessible controls, including keyboard focus, readable contrast, and status messages for processing errors.

## Distinctive research features

These features are intended to make VisionMatrix feel like an investigative laboratory rather than another image-filter gallery.

- **Degradation simulator:** create controlled blur, Gaussian noise, salt-and-pepper noise, JPEG artifacts, pixelation, and brightness shifts from a clean image. The simulator records the exact corruption recipe so restoration results can be compared fairly.
- **Algorithm autopsy:** show a difference heatmap, edge-retention score, noise-residual preview, histogram shift, and changed-pixel percentage beside every output. The interface explains where the algorithm helped and where it introduced artifacts.
- **Quality frontier explorer:** sweep a parameter such as SVD rank or restoration strength and plot quality versus storage cost or processing time. Users can select a point on the frontier instead of guessing a setting.
- **Restoration confidence map:** estimate per-region reliability using local residual/error signals and label areas as stable, changed, or uncertain. This is presented as an estimate, not as ground-truth certainty.
- **Counterfactual comparison:** let users hold one operation constant while changing one parameter, then highlight only the visual and metric differences caused by that parameter.
- **Experiment replay timeline:** display the full chain of operations as reversible steps, with the ability to reopen any intermediate image and branch a new experiment from it.
- **Compression budget mode:** let users enter a target file-size or quality budget and recommend the lowest SVD rank that satisfies it, with a visible explanation of the trade-off.
- **Mathematical fingerprint:** summarize each image with dimensions, rank-energy curve, dominant singular directions, entropy, and frequency distribution so two images can be compared mathematically before visual inspection.
- **Privacy-first processing badge:** clearly indicate that uploads, models, and generated outputs stay local, and show storage locations and cleanup controls in the experiment details.

## Constraints and technical calls

- Keep the current static frontend and FastAPI backend for the first implementation slice.
- Extend the existing SQLite `Experiment` model rather than introduce a new database layer.
- Use NumPy/OpenCV/scikit-image for classical processing and metrics already supported by the project.
- Keep uploads and generated outputs local.
- Enforce existing upload/output size limits and validate every user-controlled parameter on the backend.
- Add tests around metric calculations, SVD rank behavior, experiment persistence, and API validation.

## Resolved decisions

- MSE, PSNR, and SSIM require a reference image. For normal processing, the original upload is the reference only when the operation preserves dimensions and the comparison is mathematically meaningful; otherwise the UI marks reference metrics unavailable. A future paired-dataset workflow may provide a ground-truth reference explicitly.
- Saved experiments are reopenable after restarts. Source uploads and generated outputs are retained under local storage, and experiment records keep the relative paths and parameters needed to reproduce the operation. Cleanup remains an explicit user action.
- Existing routes, endpoints, response fields, and database records remain backward-compatible. New fields and endpoints are additive; schema changes use a small migration or safe nullable defaults.
- The first benchmark compares the existing classical restoration algorithms, depixelization, and SVD modes on the same uploaded image. Algorithms must produce comparable image outputs; metrics are shown only where a valid reference exists, and processing time is always shown.
- The first report format is a self-contained HTML file with embedded images, parameters, metrics, charts where available, explanation text, notes, and timestamps. It must remain readable when copied away from the application directory.
- AI configuration is out of scope for the first implementation slice. The backend exposes a truthful availability status and the UI explains how a future local model could be connected; no model discovery, download, or inference integration is implied.

## Delivery slices

1. Establish the unified experiment shell and improve dashboard/navigation so the main workflow is clear.
2. Implement comparison, metrics, explanation panels, presets, and experiment metadata.
3. Build the SVD educational charts and rank comparison study.
4. Add analysis tabs, benchmark mode, and HTML report export.
5. Refine learning/research mode presentation, accessibility, responsive behavior, and tests.
6. Add the distinctive research features in this order: degradation simulator, algorithm autopsy, quality frontier explorer, experiment replay, then confidence and mathematical fingerprint views.

## Open builder decisions

The builder may choose the charting approach compatible with the current no-build frontend, the exact layout of the guided workspace, and sensible default preset parameters. These choices must preserve the workflow, the metric rules, and the honesty about unavailable ground truth or AI models described above.
