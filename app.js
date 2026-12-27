const configuredApi = window.VISIONMATRIX_API_BASE_URL || localStorage.getItem("VISIONMATRIX_API_BASE_URL") || "";
const API = (configuredApi || "http://127.0.0.1:8000").replace(/\/+$/, "");
const page = document.querySelector("#page");
const sidebar = document.querySelector("#sidebar");
const breadcrumb = document.querySelector("#breadcrumb");

let sourceFile = null;
let sourceImage = null;
let resultBlob = null;
let activePage = "dashboard";
let resultCanvas = null;

const pageNames = {
  dashboard: "Dashboard",
  restoration: "Image Restoration Studio",
  compression: "Image Compression Studio",
  reconstruction: "Image Reconstruction",
  ai: "AI Enhancement Studio",
  intelligence: "Image Intelligence Lab",
  degradation: "Degradation Simulator",
  autopsy: "Algorithm Autopsy",
  frontier: "Quality Frontier",
  svd: "Advanced SVD Laboratory",
  playground: "Algorithm Playground",
  datasets: "Dataset Manager",
  benchmark: "Benchmark Center",
  math: "Mathematical Lab",
  history: "Experiment History",
  reports: "Report Generator",
  settings: "Settings"
};

function toast(message) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.hidden = true, 2600);
}

async function apiStatus() {
  const status = document.querySelector(".system-status");
  const label = document.querySelector("#apiStatus");
  try {
    const response = await fetch(`${API}/api/health`);
    if (!response.ok) throw new Error();
    status.classList.add("online");
    label.textContent = "BACKEND ONLINE";
  } catch {
    status.classList.remove("online");
    label.textContent = "BACKEND OFFLINE";
  }
}

function header(title, subtitle) {
  return `<div class="page-header"><div><div class="eyebrow">VISIONMATRIX / RESEARCH WORKSPACE</div><h1>${title}</h1><p>${subtitle}</p></div></div>`;
}

async function dashboardPage() {
  let data = { total_images_processed: 0, restoration_experiments: 0, svd_experiments: 0, datasets: 0, average_processing_time: 0, recent: [] };
  try {
    const response = await fetch(`${API}/api/dashboard`);
    if (response.ok) data = await response.json();
  } catch {}
  const rows = data.recent.length ? data.recent.map(row => `
    <tr><td>${row.experiment_id.slice(0, 12)}</td><td>${row.operation}</td><td>${row.algorithm}</td><td>${row.psnr?.toFixed(2) ?? "—"}</td><td>${new Date(row.created_at * 1000).toLocaleString()}</td></tr>`
  ).join("") : `<tr><td colspan="5"><div class="empty"><strong>No experiments yet</strong>Complete an image operation to begin.</div></td></tr>`;
  return `${header("Research Dashboard", "Actual processing activity and persistent experiment statistics")}
    <div class="grid-4">
      ${metric("Images processed", data.total_images_processed)}
      ${metric("Restoration experiments", data.restoration_experiments)}
      ${metric("SVD experiments", data.svd_experiments)}
      ${metric("Average processing time", `${data.average_processing_time.toFixed(3)} s`)}
    </div>
    <div class="grid-2" style="margin-top:14px">
      <section class="section-card"><div class="section-card-header"><h2>Recent experiments</h2></div>
        <div class="section-card-body"><table class="table"><thead><tr><th>ID</th><th>Operation</th><th>Algorithm</th><th>PSNR</th><th>Created</th></tr></thead><tbody>${rows}</tbody></table></div>
      </section>
      <section class="section-card"><div class="section-card-header"><h2>Processing overview</h2></div>
        <div class="section-card-body"><div class="empty"><strong>Activity chart ready</strong>${data.total_images_processed ? "Results are loaded from the database." : "Process an image to generate activity."}</div></div>
      </section>
    </div>`;
}

function metric(label, value) {
  return `<article class="card metric-card"><span>${label}</span><strong>${value}</strong><small>LIVE / DATABASE</small></article>`;
}

function studioTemplate(options = {}) {
  const isSvd = options.svd;
  return `${header(options.title, options.subtitle)}
  <div class="studio-layout">
    <aside class="card control-panel">
      <section><h3>01 / Source image</h3>
        <label class="upload-zone" id="uploadZone"><input type="file" id="fileInput" accept="image/png,image/jpeg,image/webp"><span style="font-size:22px">＋</span><strong>Load image evidence</strong><small>PNG, JPG or WebP · 25 MB max</small></label>
        <button class="secondary-button" id="clearButton" style="margin-top:7px" disabled>Clear image</button>
      </section>
      <section><h3>02 / Algorithm</h3>
        ${options.controls ?? ""}
      </section>
      ${options.presets ? `<section><h3>03 / Presets</h3><div class="preset-grid">${options.presets}</div></section>` : ""}
      <section><button class="primary-button" id="runButton" disabled>${options.runLabel ?? "Run processing"} →</button></section>
      ${options.extra ? `<section>${options.extra}</section>` : ""}
    </aside>
    <section class="card preview-card">
      <div class="preview-toolbar"><strong id="imageName">NO IMAGE LOADED</strong><div><label class="reveal-control" for="revealRange">BEFORE / AFTER <input id="revealRange" type="range" min="0" max="100" value="50" disabled></label><button id="compareButton" disabled>ORIGINAL</button><button id="downloadButton" disabled>DOWNLOAD PNG</button></div></div>
      <div class="image-viewport" id="viewport">
        <canvas id="sourceCanvas"></canvas><canvas id="resultCanvas"></canvas>
        <div class="preview-empty" id="previewEmpty"><div class="crosshair"></div><h2>Awaiting image evidence</h2><p>Upload an image to begin analysis.</p></div>
        <div class="processing-overlay" id="processing" hidden><div><div class="spinner"></div><strong>Processing pixels</strong></div></div>
      </div>
      <footer class="preview-footer"><div><span>ORIGINAL</span><strong id="originalSize">—</strong></div><div><span>OUTPUT</span><strong id="outputSize">—</strong></div><div><span>ENGINE</span><strong id="engineInfo">${isSvd ? "NUMPY SVD" : "LOCAL / OPENCV"}</strong></div></footer>
    </section>
  </div>`;
}

function bindStudio({ algorithmControl = "algorithm", runServer = null, analyze = false } = {}) {
  const upload = document.querySelector("#fileInput");
  const zone = document.querySelector("#uploadZone");
  const sourceCanvas = document.querySelector("#sourceCanvas");
  const sourceCtx = sourceCanvas.getContext("2d");
  resultCanvas = document.querySelector("#resultCanvas");
  const resultCtx = resultCanvas.getContext("2d");
  const previewEmpty = document.querySelector("#previewEmpty");
  const processing = document.querySelector("#processing");
  const revealRange = document.querySelector("#revealRange");
  window.onresize = syncPreviewCanvases;

  const strength = document.querySelector("#strength");
  if (strength) {
    strength.addEventListener("input", () => {
      const output = document.querySelector("#strengthValue");
      if (output) output.textContent = Number(strength.value).toFixed(1);
    });
  }
  const rank = document.querySelector("#rank");
  if (rank) {
    rank.addEventListener("input", () => {
      const output = document.querySelector("#rankValue");
      if (output) output.textContent = rank.value;
    });
  }
  const compareRanksButton = document.querySelector("#compareRanksButton");
  if (compareRanksButton) compareRanksButton.addEventListener("click", compareSvdRanks);

  function loadFile(file) {
    if (!file || !["image/jpeg","image/png","image/webp"].includes(file.type)) {
      toast("Unsupported image format");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      toast("Image exceeds 25 MB");
      return;
    }
    sourceFile = file;
    resultBlob = null;
    document.querySelector("#outputSize").textContent = "—";
    document.querySelector("#downloadButton").disabled = true;
    document.querySelector("#compareButton").disabled = true;
    revealRange.disabled = true;
    const reader = new FileReader();
    reader.onload = event => {
      const image = new Image();
      image.onload = () => {
        sourceImage = image;
        previewEmpty.hidden = true;
        document.querySelector("#imageName").textContent = file.name.toUpperCase();
        document.querySelector("#originalSize").textContent = `${image.naturalWidth} × ${image.naturalHeight} PX`;
        document.querySelector("#runButton").disabled = false;
        document.querySelector("#clearButton").disabled = false;
        const compareRanksButton = document.querySelector("#compareRanksButton");
        if (compareRanksButton) compareRanksButton.disabled = false;
        sourceCanvas.width = image.naturalWidth;
        sourceCanvas.height = image.naturalHeight;
        sourceCtx.drawImage(image, 0, 0);
        resultCanvas.width = image.naturalWidth;
        resultCanvas.height = image.naturalHeight;
        resultCtx.drawImage(image, 0, 0);
        syncPreviewCanvases();
        toast("Image loaded");
        if (analyze) analyzeLoadedImage();
      };
      image.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }

  async function analyzeLoadedImage() {
    if (!sourceFile) return;
    const form = new FormData();
    form.append("file", sourceFile);
    try {
      const response = await fetch(`${API}/api/analyze`, { method: "POST", body: form });
      if (!response.ok) throw new Error(await response.text());
      const data = await response.json();
      const panel = document.querySelector("#analysisResults");
      if (panel) panel.innerHTML = `
        <div class="analysis-grid">
          ${analysisItem("Brightness", data.brightness)}
          ${analysisItem("Contrast", data.contrast)}
          ${analysisItem("Blur estimate", data.blur_estimate)}
          ${analysisItem("Noise estimate", data.noise_estimate)}
          ${analysisItem("Sharpness", data.sharpness)}
          ${analysisItem("Recommendation", data.recommendation)}
        </div>`;
    } catch {
      toast("Image analysis failed");
    }
  }

  upload.addEventListener("change", event => loadFile(event.target.files[0]));
  ["dragenter","dragover"].forEach(name => zone.addEventListener(name, event => { event.preventDefault(); zone.classList.add("dragging"); }));
  ["dragleave","drop"].forEach(name => zone.addEventListener(name, event => { event.preventDefault(); zone.classList.remove("dragging"); }));
  zone.addEventListener("drop", event => loadFile(event.dataTransfer.files[0]));

  document.querySelector("#clearButton").addEventListener("click", () => {
    sourceFile = null;
    sourceImage = null;
    sourceCanvas.width = 0;
    sourceCanvas.height = 0;
    resultCanvas.width = 0;
    resultCanvas.height = 0;
    resultCanvas.style.width = "";
    resultCanvas.style.height = "";
    sourceCanvas.style.width = "";
    sourceCanvas.style.height = "";
    resultCanvas.style.clipPath = "";
    document.querySelector("#viewport").classList.remove("compare-off");
    resultBlob = null;
    previewEmpty.hidden = false;
    document.querySelector("#imageName").textContent = "NO IMAGE LOADED";
    document.querySelector("#originalSize").textContent = "—";
    document.querySelector("#outputSize").textContent = "—";
    document.querySelector("#runButton").disabled = true;
    document.querySelector("#clearButton").disabled = true;
    document.querySelector("#downloadButton").disabled = true;
    document.querySelector("#compareButton").disabled = true;
    const compareRanksButton = document.querySelector("#compareRanksButton");
    if (compareRanksButton) compareRanksButton.disabled = true;
    revealRange.disabled = true;
    revealRange.value = 50;
  });

  document.querySelector("#runButton").addEventListener("click", async () => {
    if (!sourceFile) return;
    processing.hidden = false;
    try {
      await runServer();
    } catch (error) {
      toast(error.message || "Processing failed");
    } finally {
      processing.hidden = true;
    }
  });

  const compare = document.querySelector("#compareButton");
  compare.addEventListener("click", () => {
    if (!resultCanvas?.width) return;
    document.querySelector("#viewport").classList.toggle("compare-off");
    const showOriginal = document.querySelector("#viewport").classList.contains("compare-off");
    compare.textContent = showOriginal ? "ENHANCED" : "ORIGINAL";
  });
  revealRange.addEventListener("input", () => {
    resultCanvas.style.clipPath = `inset(0 0 0 ${revealRange.value}%)`;
  });
  document.querySelector("#downloadButton").addEventListener("click", () => {
    if (!resultBlob) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(resultBlob);
    link.download = `${sourceFile.name.replace(/\.[^.]+$/, "")}-processed.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  document.querySelectorAll("[data-preset]").forEach(button => button.addEventListener("click", () => {
    document.querySelectorAll("[data-preset]").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    const values = JSON.parse(button.dataset.values);
    Object.entries(values).forEach(([id, value]) => {
      const input = document.querySelector(`#${id}`);
      if (input) input.value = value;
    });
  }));
}

function analysisItem(label, value) {
  return `<div><span>${label}</span><strong>${typeof value === "number" ? value : String(value)}</strong></div>`;
}

function syncPreviewCanvases() {
  const original = document.querySelector("#sourceCanvas");
  const result = document.querySelector("#resultCanvas");
  const viewport = document.querySelector("#viewport");
  if (!original || !result || !viewport || !original.width || !original.height) return;
  const fitWidth = Math.max(1, viewport.clientWidth - 40);
  const fitHeight = Math.max(1, viewport.clientHeight - 40);
  const displayScale = Math.min(fitWidth / original.width, fitHeight / original.height);
  const displayWidth = `${Math.round(original.width * displayScale)}px`;
  const displayHeight = `${Math.round(original.height * displayScale)}px`;
  [original, result].forEach(canvas => {
    canvas.style.width = displayWidth;
    canvas.style.height = displayHeight;
  });
}

function setCanvasOutput(blob) {
  resultBlob = blob;
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.onload = () => {
    const canvas = document.querySelector("#resultCanvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d").drawImage(image, 0, 0);
    syncPreviewCanvases();
    document.querySelector("#outputSize").textContent = `${image.naturalWidth} × ${image.naturalHeight} PX`;
    document.querySelector("#downloadButton").disabled = false;
    document.querySelector("#compareButton").disabled = false;
    document.querySelector("#viewport").classList.remove("compare-off");
    document.querySelector("#compareButton").textContent = "ORIGINAL";
    revealRange.disabled = false;
    revealRange.value = 50;
    resultCanvas.style.clipPath = "";
    URL.revokeObjectURL(url);
  };
  image.src = url;
}

async function serverRestorationRun() {
  const form = new FormData();
  form.append("file", sourceFile);
  form.append("algorithm", document.querySelector("#algorithm").value);
  form.append("strength", document.querySelector("#strength").value);
  const response = await fetch(`${API}/api/restoration`, { method: "POST", body: form });
  if (!response.ok) throw new Error(await response.text());
  const data = await response.json();
  const download = await fetch(`${API}${data.download_url}`);
  setCanvasOutput(await download.blob());
  toast(`Restoration complete · ${data.processing_time.toFixed(3)} s`);
}

async function serverSvdRun() {
  const form = new FormData();
  form.append("file", sourceFile);
  form.append("k", document.querySelector("#rank").value);
  form.append("mode", document.querySelector("#svdMode").value);
  const response = await fetch(`${API}/api/svd`, { method: "POST", body: form });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.detail || "SVD failed");
  }
  const data = await response.json();
  const download = await fetch(`${API}${data.download_url}`);
  if (!download.ok) throw new Error("Could not load the reconstructed image");
  setCanvasOutput(await download.blob());
  const engine = document.querySelector("#engineInfo");
  engine.textContent = `K ${data.k} · PSNR ${formatQuality(data.psnr)}`;
  const energy = document.querySelector("#svdEnergy");
  if (energy) energy.textContent = `${(data.energy_retention[0] * 100).toFixed(2)}%`;
  const compression = document.querySelector("#svdCompression");
  if (compression) compression.textContent = `${data.storage.compression_ratio.toFixed(2)}×`;
  const quality = document.querySelector("#svdQuality");
  if (quality) quality.textContent = `${formatQuality(data.psnr)} dB / ${data.ssim.toFixed(4)}`;
  drawSpectrum(data.singular_values_preview, data.k);
  toast(`SVD complete · PSNR ${formatQuality(data.psnr)} dB`);
}

function formatQuality(value) {
  return value === null || value === undefined || !Number.isFinite(Number(value)) ? "∞" : Number(value).toFixed(2);
}

function drawSpectrum(values, rankK) {
  const canvas = document.querySelector("#svdSpectrum");
  if (!canvas || !Array.isArray(values) || !values.length) return;
  const ctx = canvas.getContext("2d");
  const width = canvas.width, height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  const pad = { left: 34, right: 12, top: 14, bottom: 20 };
  const max = Math.max(...values, 1e-9);
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  ctx.strokeStyle = "#dde2ec";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.left, pad.top, plotW, plotH);
  ctx.fillStyle = "#738095";
  ctx.font = "9px 'IBM Plex Mono', monospace";
  ctx.fillText("σᵢ (log)", 4, pad.top + 8);
  ctx.fillText("singular value index", width - 118, height - 5);
  ctx.beginPath();
  values.forEach((value, index) => {
    const x = pad.left + (index / Math.max(1, values.length - 1)) * plotW;
    const y = pad.top + plotH - (Math.log10(1 + value) / Math.log10(1 + max)) * plotH;
    if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = "#6d5dfc";
  ctx.lineWidth = 2;
  ctx.stroke();
  if (rankK >= 1) {
    const clamped = Math.min(rankK, values.length);
    const x = pad.left + ((clamped - 1) / Math.max(1, values.length - 1)) * plotW;
    ctx.beginPath();
    ctx.moveTo(x, pad.top);
    ctx.lineTo(x, pad.top + plotH);
    ctx.strokeStyle = "#35b8cf";
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#35b8cf";
    ctx.fillText(`k=${rankK}`, Math.min(x + 4, width - 42), pad.top + 10);
  }
}

async function compareSvdRanks() {
  if (!sourceFile) return toast("Load an image first");
  const container = document.querySelector("#compareResults");
  const button = document.querySelector("#compareRanksButton");
  const form = new FormData();
  form.append("file", sourceFile);
  form.append("ranks", document.querySelector("#compareRanks").value);
  form.append("mode", document.querySelector("#svdMode").value);
  button.disabled = true;
  button.textContent = "Comparing…";
  try {
    const response = await fetch(`${API}/api/svd/compare`, { method: "POST", body: form });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || "Rank comparison failed");
    const rows = data.results.map(row => `<tr><td>${row.k}</td><td>${(row.energy_retention[0] * 100).toFixed(2)}%</td><td>${row.storage.compression_ratio.toFixed(2)}×</td><td>${row.mse.toFixed(4)}</td><td>${formatQuality(row.psnr)}</td><td>${row.ssim.toFixed(4)}</td><td><a class="chip" href="${API}${row.download_url}" target="_blank" rel="noopener">PNG</a></td></tr>`).join("");
    container.innerHTML = `<div class="compare-table-wrap"><table class="table"><thead><tr><th>K</th><th>Energy</th><th>Ratio</th><th>MSE</th><th>PSNR</th><th>SSIM</th><th>Image</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    toast(`Compared ${data.results.length} ranks`);
  } catch (error) {
    toast(error.message || "Rank comparison failed");
  } finally {
    button.disabled = false;
    button.textContent = "Compare ranks";
  }
}

async function serverDepixelizeRun() {
  const form = new FormData();
  form.append("file", sourceFile);
  form.append("scale", document.querySelector("#depixelScale").value);
  form.append("strength", document.querySelector("#depixelStrength").value);
  const response = await fetch(`${API}/api/depixelize`, { method: "POST", body: form });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.detail || "Depixelization failed");
  }
  const data = await response.json();
  const download = await fetch(`${API}${data.download_url}`);
  if (!download.ok) throw new Error("Could not load the processed image");
  setCanvasOutput(await download.blob());
  document.querySelector("#engineInfo").textContent = `${data.dimensions.width} × ${data.dimensions.height} · CUBIC`;
  toast(`Pixel artifacts reduced · ${data.processing_time.toFixed(3)} s`);
}

async function renderPage(name) {
  activePage = name;
  document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.page === name));
  breadcrumb.textContent = `WORKSPACE / ${pageNames[name].toUpperCase()}`;
  if (name === "dashboard") {
    page.innerHTML = await dashboardPage();
  } else if (name === "restoration" || name === "intelligence") {
    const controls = name === "restoration"
      ? `<div class="field"><label for="algorithm">Algorithm <span>REAL</span></label><select id="algorithm"><option value="gaussian">Gaussian deblurring reduction</option><option value="median">Median denoising</option><option value="bilateral">Bilateral denoising</option><option value="laplacian">Laplacian sharpening</option><option value="clahe">CLAHE enhancement</option><option value="histogram">Histogram equalization</option><option value="wiener">Wiener deconvolution</option></select></div><div class="field"><label for="strength">Strength <span id="strengthValue">1.0</span></label><input id="strength" type="range" min="0.1" max="3" step="0.1" value="1"></div>`
      : `<div class="field"><label for="depixelScale">Upscale <span>INTERPOLATION</span></label><select id="depixelScale"><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option></select></div>
        <div class="field"><label for="depixelStrength">Artifact reduction <span id="depixelStrengthValue">1.0</span></label><input id="depixelStrength" type="range" min="0" max="2" step="0.1" value="1"></div>
        <div class="notice"><strong>Accuracy note</strong> This reduces visible pixel blocks and enlarges the image; it cannot recover details missing from the source.</div>
        <div id="analysisResults"><div class="empty"><strong>Analysis pending</strong>Upload an image to calculate real metrics.</div></div>`;
    const presets = name === "restoration"
      ? `<button class="active" data-preset data-values='{"strength":"0.7","algorithm":"gaussian"}'>Light blur</button><button data-preset data-values='{"strength":"2","algorithm":"gaussian"}'>Heavy blur</button><button data-preset data-values='{"strength":"1.5","algorithm":"median"}'>Noise</button><button data-preset data-values='{"strength":"1.8","algorithm":"clahe"}'>Low light</button>` : "";
    page.innerHTML = studioTemplate({
      title: name === "restoration" ? "Image Restoration Studio" : "Image Intelligence Lab",
      subtitle: name === "restoration" ? "Real local deblurring, denoising and enhancement algorithms" : "Actual dimensions, brightness, contrast, blur, sharpness and noise estimates",
      controls,
      presets
    });
    bindStudio({ runServer: name === "restoration" ? serverRestorationRun : serverDepixelizeRun, analyze: name === "intelligence" });
    const depixelStrength = document.querySelector("#depixelStrength");
    if (depixelStrength) {
      depixelStrength.addEventListener("input", () => {
        document.querySelector("#depixelStrengthValue").textContent = Number(depixelStrength.value).toFixed(1);
      });
    }
  } else if (name === "svd" || name === "compression" || name === "reconstruction") {
    const mode = name === "reconstruction" ? "rgb" : "grayscale";
    page.innerHTML = studioTemplate({
      svd: true,
      title: name === "reconstruction" ? "SVD Reconstruction" : name === "compression" ? "SVD Compression Studio" : "Advanced SVD Laboratory",
      subtitle: "Rank-K approximation using real singular value decomposition",
      controls: `<div class="field"><label for="rank">Rank K <span id="rankValue">20</span></label><input id="rank" type="range" min="1" max="100" value="20"></div><div class="field"><label for="svdMode">Decomposition mode</label><select id="svdMode"><option value="${mode}">${mode === "rgb" ? "RGB channel-wise" : "Grayscale"}</select></div><div class="analysis-grid" id="svdInfo"><div><span>Formula</span><strong>Aₖ=UₖΣₖVᵀₖ</strong></div><div><span>Energy kept</span><strong id="svdEnergy">—</strong></div><div><span>Compression ratio</span><strong id="svdCompression">—</strong></div><div><span>PSNR / SSIM</span><strong id="svdQuality">—</strong></div></div>`,
      extra: `<h3>04 / Rank comparison & spectrum</h3><div class="field"><label for="compareRanks">Ranks <span>comma separated, max 8</span></label><input id="compareRanks" value="5,10,20,50,100"></div><button class="secondary-button" id="compareRanksButton" disabled>Compare ranks</button><canvas id="svdSpectrum" class="spectrum-canvas" width="460" height="150"></canvas><div id="compareResults"></div>`
    });
    bindStudio({ runServer: serverSvdRun });
  } else if (name === "history") {
    await historyPage();
  } else if (name === "reports") {
    page.innerHTML = `${header("Report Generator","Generate downloadable HTML/PDF-ready academic reports")}
      <section class="section-card"><div class="section-card-header"><h2>Experiment report</h2></div><div class="section-card-body">
      <div class="field"><label for="reportTitle">Experiment title</label><input id="reportTitle" value="VisionMatrix Image Restoration Report"></div>
      <div class="field"><label for="observations">Observations</label><textarea id="observations" rows="7" placeholder="Enter measured observations. No findings are fabricated."></textarea></div>
      <button class="primary-button" id="reportButton" style="margin-top:12px">Generate HTML report</button></div></section>`;
    document.querySelector("#reportButton").addEventListener("click", () => {
      const title = document.querySelector("#reportTitle").value;
      const observations = document.querySelector("#observations").value;
      const report = `<!doctype html><html><head><title>${title}</title><style>body{font-family:Arial;max-width:900px;margin:auto;padding:40px}h1{color:#18233a}</style></head><body><h1>${title}</h1><h2>Objective</h2><p>Document and evaluate actual image processing results.</p><h2>Observations</h2><p>${observations || "No observations provided."}</p><h2>Reproducibility</h2><p>Processed locally with VisionMatrix 4.0. Verify the cited algorithm parameters against the saved experiment record.</p></body></html>`;
      const blob = new Blob([report], { type: "text/html" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "visionmatrix-report.html";
      link.click();
    });
  } else if (name === "math") {
    const curriculum = ["Foundations", "Vector Spaces", "Matrices", "Linear Transformations", "Linear Systems", "Eigenvalues and Eigenvectors", "Theory of Equations I", "Theory of Equations II", "Reciprocal Equations", "Singular Value Decomposition"];
    page.innerHTML = `${header("Mathematical Lab", "Interactive linear algebra and theory of equations tools")}
      <div class="grid-2">
        <section class="section-card"><div class="section-card-header"><h2>Matrix operations & Gaussian elimination</h2></div><div class="section-card-body">
          <div class="field"><label for="matrixA">Matrix A <span>rows separated by ;</span></label><input id="matrixA" value="1,2,3;4,5,6;7,8,10"></div>
          <div class="field"><label for="matrixB">Matrix B <span>for A+B and A×B</span></label><input id="matrixB" value="2,0,1;1,3,2;0,1,4"></div>
          <div class="math-actions">
            <button class="chip" data-matrix-op="transpose">Aᵀ</button>
            <button class="chip" data-matrix-op="add">A + B</button>
            <button class="chip" data-matrix-op="multiply">A × B</button>
            <button class="chip" data-matrix-op="determinant">det(A)</button>
            <button class="chip" data-matrix-op="rank">rank(A)</button>
            <button class="chip" data-matrix-op="rref">Gaussian elimination</button>
            <button class="chip" data-matrix-op="eigen">Eigenvalues & eigenvectors</button>
          </div>
          <div class="math-output" id="matrixResult"><div class="empty"><strong>Ready</strong>Choose an operation to calculate with real numbers.</div></div>
        </div></section>
        <section class="section-card"><div class="section-card-header"><h2>Theory of equations</h2></div><div class="section-card-body">
          <div class="field"><label for="polyInput">Polynomial coefficients <span>highest degree first</span></label><input id="polyInput" value="1,-6,11,-6"></div>
          <div class="field"><label for="polyPoint">Evaluate / divide at x or root r</label><input id="polyPoint" type="number" step="any" value="1"></div>
          <div class="math-actions">
            <button class="chip" data-poly-op="roots">Find all roots</button>
            <button class="chip" data-poly-op="evaluate">Evaluate p(r)</button>
            <button class="chip" data-poly-op="divide">Divide by (x − r)</button>
            <button class="chip" data-poly-op="relations">Root relations</button>
          </div>
          <div class="math-output" id="polyResult"><div class="empty"><strong>Ready</strong>Enter coefficients such as 1,-6,11,-6.</div></div>
        </div></section>
      </div>
      <section class="section-card" style="margin-top:14px"><div class="section-card-header"><h2>10-module curriculum</h2></div><div class="section-card-body"><table class="table"><tbody>${curriculum.map((item, index) => `<tr><td>${index + 1}</td><td>${item}</td></tr>`).join("")}</tbody></table></div></section>`;
    document.querySelectorAll("[data-matrix-op]").forEach(button => button.addEventListener("click", () => runMatrixOperation(button.dataset.matrixOp)));
    document.querySelectorAll("[data-poly-op]").forEach(button => button.addEventListener("click", () => runPolynomialOperation(button.dataset.polyOp)));
  } else if (name === "datasets") {
    page.innerHTML = `${header("Dataset Manager","Organize local research datasets without automatic downloads")}
      <div class="grid-3"><section class="section-card"><div class="section-card-header"><h2>Compression</h2></div><div class="section-card-body"><div class="empty"><strong>Kodak</strong>Import a licensed local dataset.</div></div></section><section class="section-card"><div class="section-card-header"><h2>Deblurring</h2></div><div class="section-card-body"><div class="empty"><strong>GoPro / RealBlur</strong>Import only with source approval.</div></div></section><section class="section-card"><div class="section-card-header"><h2>Super-resolution</h2></div><div class="section-card-body"><div class="empty"><strong>DIV2K / REDS</strong>No datasets downloaded automatically.</div></div></section></div>`;
  } else if (["degradation", "autopsy", "frontier"].includes(name)) {
    researchToolsPage(name);
  } else {
    const subtitles = {
      ai: "Optional local model status and traditional OpenCV fallback",
      playground: "Compare compatible algorithms using real processing outputs",
      benchmark: "Reference-based PSNR and SSIM measurements",
      settings: "Application, storage and interface settings"
    };
    page.innerHTML = `${header(pageNames[name], subtitles[name] ?? "Professional research workspace")}
      <section class="section-card"><div class="section-card-header"><h2>${pageNames[name]}</h2></div><div class="section-card-body"><div class="empty"><strong>${name === "ai" ? "Traditional fallback available" : "Workspace ready"}</strong>${name === "ai" ? "No AI model is claimed or downloaded. Install and configure a compatible local model separately." : "Use this page after importing or processing an image."}</div></div></section>`;
  }
  window.scrollTo(0,0);
  sidebar.classList.remove("mobile-open");
}

function researchToolsPage(name) {
  const config = {
    degradation: {
      title: "Degradation Simulator",
      subtitle: "Create controlled image corruption recipes for repeatable restoration experiments",
      body: `<div class="field"><label for="degradeKind">Degradation</label><select id="degradeKind"><option value="blur">Gaussian blur</option><option value="gaussian-noise">Gaussian noise</option><option value="salt-pepper">Salt-and-pepper noise</option><option value="brightness">Brightness increase</option></select></div><div class="field"><label for="degradeStrength">Strength</label><input id="degradeStrength" type="range" min="0" max="2" step="0.1" value="1"></div><div class="field"><label for="degradeFile">Source image</label><input id="degradeFile" type="file" accept="image/png,image/jpeg,image/webp"></div><button class="primary-button" id="degradeRun">Create degradation</button>`
    },
    autopsy: {
      title: "Algorithm Autopsy",
      subtitle: "Compare processed output with an explicit reference of matching dimensions",
      body: `<div class="field"><label for="processedFile">Processed image</label><input id="processedFile" type="file" accept="image/png,image/jpeg,image/webp"></div><div class="field"><label for="referenceFile">Reference image</label><input id="referenceFile" type="file" accept="image/png,image/jpeg,image/webp"></div><button class="primary-button" id="autopsyRun">Run comparison</button>`
    },
    frontier: {
      title: "Quality Frontier",
      subtitle: "Sweep Gaussian restoration strength and inspect MSE/PSNR trade-offs",
      body: `<div class="field"><label for="frontierFile">Source image</label><input id="frontierFile" type="file" accept="image/png,image/jpeg,image/webp"></div><div class="research-inline"><div class="field"><label for="frontierStart">Start strength</label><input id="frontierStart" type="number" min="0.1" max="5" step="0.1" value="0.5"></div><div class="field"><label for="frontierEnd">End strength</label><input id="frontierEnd" type="number" min="0.1" max="5" step="0.1" value="3"></div><div class="field"><label for="frontierCount">Points</label><input id="frontierCount" type="number" min="2" max="20" value="6"></div></div><button class="primary-button" id="frontierRun">Run sweep</button>`
    }
  }[name];

  page.innerHTML = `${header(config.title, config.subtitle)}
    <div class="grid-2 research-tools-layout"><section class="section-card"><div class="section-card-header"><h2>Configuration</h2></div><div class="section-card-body">${config.body}</div></section>
    <section class="section-card"><div class="section-card-header"><h2>Results</h2></div><div class="section-card-body" id="researchResults"><div class="empty"><strong>Ready</strong>Configure and run the tool.</div></div></section></div>`;

  if (name === "degradation") {
    document.querySelector("#degradeRun").addEventListener("click", runDegradation);
  } else if (name === "autopsy") {
    document.querySelector("#autopsyRun").addEventListener("click", runAutopsy);
  } else {
    document.querySelector("#frontierRun").addEventListener("click", runFrontier);
  }
}

async function runDegradation() {
  const file = document.querySelector("#degradeFile").files[0];
  if (!file) return toast("Choose a source image");
  const form = new FormData();
  form.append("file", file);
  form.append("kind", document.querySelector("#degradeKind").value);
  form.append("strength", document.querySelector("#degradeStrength").value);
  const response = await fetch(`${API}/api/degrade`, { method: "POST", body: form });
  if (!response.ok) return toast("Degradation failed");
  const data = await response.json();
  document.querySelector("#researchResults").innerHTML = `<div class="empty"><strong>Degradation created</strong>Processed locally in ${data.processing_time.toFixed(3)} s.</div><img class="research-image" src="${API}${data.download_url}" alt="Degraded result">`;
}

async function runAutopsy() {
  const processed = document.querySelector("#processedFile").files[0];
  const reference = document.querySelector("#referenceFile").files[0];
  if (!processed || !reference) return toast("Choose both processed and reference images");
  const form = new FormData();
  form.append("file", processed);
  form.append("reference", reference);
  const response = await fetch(`${API}/api/autopsy`, { method: "POST", body: form });
  if (!response.ok) return toast("Autopsy failed");
  const data = await response.json();
  if (!data.reference_valid) {
    document.querySelector("#researchResults").innerHTML = `<div class="notice"><strong>Reference dimensions do not match</strong>No reference metrics are reported.</div>`;
    return;
  }
  document.querySelector("#researchResults").innerHTML = `<div class="analysis-grid"><div><span>Changed pixels</span><strong>${data.changed_pixel_percentage.toFixed(2)}%</strong></div><div><span>Laplacian variance</span><strong>${data.laplacian_variance.toFixed(2)}</strong></div><div><span>MSE</span><strong>${data.mse.toFixed(4)}</strong></div><div><span>PSNR</span><strong>${Number.isFinite(data.psnr) ? data.psnr.toFixed(2) + " dB" : "Infinity"}</strong></div><div><span>SSIM</span><strong>${data.ssim.toFixed(4)}</strong></div></div><img class="research-image" src="${API}${data.heatmap_url}" alt="Residual heatmap">`;
}

async function runFrontier() {
  const file = document.querySelector("#frontierFile").files[0];
  if (!file) return toast("Choose a source image");
  const form = new FormData();
  form.append("file", file);
  form.append("start", document.querySelector("#frontierStart").value);
  form.append("end", document.querySelector("#frontierEnd").value);
  form.append("count", document.querySelector("#frontierCount").value);
  const response = await fetch(`${API}/api/frontier`, { method: "POST", body: form });
  if (!response.ok) return toast("Frontier sweep failed");
  const data = await response.json();
  const rows = data.points.map(point => `<tr><td>${point.parameter.toFixed(2)}</td><td>${point.mse.toFixed(4)}</td><td>${Number.isFinite(point.psnr) ? point.psnr.toFixed(2) : "Infinity"}</td><td>${point.processing_time.toFixed(4)} s</td></tr>`).join("");
  document.querySelector("#researchResults").innerHTML = `<table class="table"><thead><tr><th>Strength</th><th>MSE</th><th>PSNR</th><th>Time</th></tr></thead><tbody>${rows}</tbody></table>`;
}

async function historyPage() {
  let records = [];
  try {
    const response = await fetch(`${API}/api/experiments`);
    if (response.ok) records = await response.json();
  } catch {}
  const rows = records.length ? records.map(row => `<tr><td>${row.experiment_id.slice(0,12)}</td><td>${row.operation}</td><td>${row.algorithm}</td><td>${row.processing_time.toFixed(3)} s</td><td>${row.psnr?.toFixed(2) ?? "—"}</td><td><button class="chip" data-delete="${row.experiment_id}">Delete</button></td></tr>`).join("") : `<tr><td colspan="6"><div class="empty"><strong>No stored experiments</strong>Processed outputs appear here automatically.</div></td></tr>`;
  page.innerHTML = `${header("Experiment History","Persistent experiment records")}
    <section class="section-card"><div class="section-card-header"><h2>Stored records</h2></div><div class="section-card-body"><table class="table"><thead><tr><th>ID</th><th>Operation</th><th>Algorithm</th><th>Time</th><th>PSNR</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  document.querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", async () => {
    await fetch(`${API}/api/experiments/${button.dataset.delete}`, { method:"DELETE" });
    toast("Experiment deleted");
    await historyPage();
  }));
}

function formatNumber(value, digits = 4) {
  if (!Number.isFinite(value)) return String(value);
  if (Math.abs(value) < 1e-10) return "0";
  return String(Number(value.toFixed(digits)));
}

function matrixToText(matrix) {
  return matrix.map(row => row.map(value => formatNumber(value).padStart(8)).join(" ")).join("\n");
}

function parseMatrixInput(text) {
  const rows = String(text).trim().split(/[;\n]+/).map(row => row.trim()).filter(Boolean)
    .map(row => row.split(/[,\s]+/).filter(Boolean).map(Number));
  if (!rows.length || rows.some(row => !row.length || row.some(value => !Number.isFinite(value)))) {
    throw new Error("Enter a matrix of real numbers");
  }
  const columns = rows[0].length;
  if (rows.some(row => row.length !== columns)) throw new Error("Every row must have the same number of entries");
  return rows;
}

function matrixTranspose(matrix) {
  return matrix[0].map((_, col) => matrix.map(row => row[col]));
}

function matrixAdd(a, b) {
  if (a.length !== b.length || a[0].length !== b[0].length) throw new Error("A and B must have the same dimensions");
  return a.map((row, r) => row.map((value, c) => value + b[r][c]));
}

function matrixMultiply(a, b) {
  if (a[0].length !== b.length) throw new Error("Columns of A must equal rows of B");
  return a.map(row => b[0].map((_, col) => row.reduce((sum, value, index) => sum + value * b[index][col], 0)));
}

function matrixRref(input, tolerance = 1e-9) {
  const matrix = input.map(row => row.slice());
  const rows = matrix.length, cols = matrix[0].length;
  const steps = [];
  const pivots = [];
  let determinant = rows === cols ? 1 : null;
  let sign = 1;
  let pivotRow = 0;
  for (let col = 0; col < cols && pivotRow < rows; col++) {
    let best = pivotRow;
    for (let r = pivotRow + 1; r < rows; r++) {
      if (Math.abs(matrix[r][col]) > Math.abs(matrix[best][col])) best = r;
    }
    if (Math.abs(matrix[best][col]) < tolerance) continue;
    if (best !== pivotRow) {
      [matrix[best], matrix[pivotRow]] = [matrix[pivotRow], matrix[best]];
      sign *= -1;
    }
    const pivotValue = matrix[pivotRow][col];
    if (rows === cols) determinant *= pivotValue;
    matrix[pivotRow] = matrix[pivotRow].map(value => value / pivotValue);
    for (let r = 0; r < rows; r++) {
      if (r === pivotRow) continue;
      const factor = matrix[r][col];
      if (Math.abs(factor) < tolerance) continue;
      matrix[r] = matrix[r].map((value, c) => value - factor * matrix[pivotRow][c]);
    }
    pivots.push(col);
    if (steps.length < 12) steps.push({ column: col, matrix: matrix.map(row => row.slice()) });
    pivotRow += 1;
  }
  if (rows === cols) determinant = pivots.length === rows ? sign * determinant : 0;
  return { matrix, steps, pivots, rank: pivotRow, determinant };
}

const complexAdd = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const complexSub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
const complexMul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const complexDiv = (a, b) => {
  const denominator = b.re * b.re + b.im * b.im || 1e-18;
  return { re: (a.re * b.re + a.im * b.im) / denominator, im: (a.im * b.re - a.re * b.im) / denominator };
};
const complexAbs = a => Math.hypot(a.re, a.im);

function formatComplex(value, digits = 4) {
  const re = Math.abs(value.re) < 1e-9 ? 0 : value.re;
  const im = Math.abs(value.im) < 1e-9 ? 0 : value.im;
  if (!im) return formatNumber(re, digits);
  if (!re) return `${formatNumber(im, digits)}i`;
  return `${formatNumber(re, digits)} ${im >= 0 ? "+" : "−"} ${formatNumber(Math.abs(im), digits)}i`;
}

function complexPolyEval(coefficients, z) {
  let value = { re: 0, im: 0 };
  for (const coefficient of coefficients) {
    value = complexAdd(complexMul(value, z), { re: coefficient, im: 0 });
  }
  return value;
}

function polynomialRoots(input) {
  let coefficients = input.slice();
  while (coefficients.length > 1 && Math.abs(coefficients[0]) < 1e-14) coefficients.shift();
  const degree = coefficients.length - 1;
  if (degree < 1) return [];
  const lead = coefficients[0];
  coefficients = coefficients.map(value => value / lead);
  if (degree === 1) return [{ re: -coefficients[1], im: 0 }];
  const radius = 1 + Math.max(...coefficients.slice(1).map(Math.abs));
  let roots = Array.from({ length: degree }, (_, index) => {
    const angle = (2 * Math.PI * index) / degree + 0.4;
    return { re: radius * Math.cos(angle), im: radius * Math.sin(angle) };
  });
  for (let iteration = 0; iteration < 500; iteration++) {
    let maxDelta = 0;
    for (let i = 0; i < degree; i++) {
      const numerator = complexPolyEval(coefficients, roots[i]);
      let denominator = { re: 1, im: 0 };
      for (let j = 0; j < degree; j++) {
        if (j !== i) denominator = complexMul(denominator, complexSub(roots[i], roots[j]));
      }
      if (complexAbs(denominator) < 1e-18) denominator = { re: 1e-18, im: 0 };
      const delta = complexDiv(numerator, denominator);
      roots[i] = complexSub(roots[i], delta);
      maxDelta = Math.max(maxDelta, complexAbs(delta));
    }
    if (maxDelta < 1e-13) break;
  }
  return roots;
}

function polynomialText(coefficients) {
  const degree = coefficients.length - 1;
  const text = coefficients.map((value, index) => {
    const power = degree - index;
    const absValue = formatNumber(Math.abs(value));
    const lead = index === 0 ? (value < 0 ? "−" : "") : (value < 0 ? " − " : " + ");
    if (power === 0) return `${lead}${absValue}`;
    const term = Math.abs(value) === 1 ? "" : `${absValue}·`;
    return `${lead}${term}x${power > 1 ? `^${power}` : ""}`;
  }).join("");
  return text || "0";
}

function syntheticDivision(coefficients, point) {
  const quotient = [];
  let remainder = 0;
  for (const coefficient of coefficients) {
    remainder = remainder * point + coefficient;
    quotient.push(remainder);
  }
  remainder = quotient.pop();
  return { quotient, remainder };
}

function eigenDecomposition(matrix) {
  const n = matrix.length;
  if (matrix.some(row => row.length !== n)) throw new Error("Eigenvalues need a square matrix");
  let b = matrix.map((row, r) => row.map((_, c) => (r === c ? 1 : 0)));
  const coefficients = [1];
  for (let k = 1; k <= n; k++) {
    b = matrixMultiply(matrix, b);
    let trace = 0;
    for (let i = 0; i < n; i++) trace += b[i][i];
    const coefficient = -trace / k;
    coefficients.push(coefficient);
    for (let i = 0; i < n; i++) b[i][i] += coefficient;
  }
  const roots = polynomialRoots(coefficients).sort((a, b) => (Math.abs(a.im) < 1e-6 ? 0 : 1) - (Math.abs(b.im) < 1e-6 ? 0 : 1) || a.re - b.re);
  const eigenvalues = roots.map(root => Math.abs(root.im) < 1e-6 ? { re: root.re, im: 0 } : root);
  const allReal = eigenvalues.every(value => !value.im);
  const eigenvectors = [];
  if (allReal) {
    for (const eigenvalue of eigenvalues) {
      const lambda = eigenvalue.re;
      const shifted = matrix.map((row, r) => row.map((value, c) => value - (r === c ? lambda : 0)));
      const reduced = matrixRref(shifted, 1e-7);
      const freeColumn = Array.from({ length: n }, (_, index) => index).find(index => !reduced.pivots.includes(index));
      if (freeColumn === undefined) continue;
      const vector = Array(n).fill(0);
      vector[freeColumn] = 1;
      reduced.pivots.forEach((pivotColumn, rowIndex) => {
        vector[pivotColumn] = -reduced.matrix[rowIndex][freeColumn];
      });
      const scale = Math.max(...vector.map(Math.abs)) || 1;
      eigenvectors.push({ value: lambda, vector: vector.map(value => value / scale) });
    }
  }
  return { characteristicPolynomial: coefficients, eigenvalues, eigenvectors, allReal };
}

function runMatrixOperation(operation) {
  const output = document.querySelector("#matrixResult");
  try {
    const a = parseMatrixInput(document.querySelector("#matrixA").value);
    const b = () => parseMatrixInput(document.querySelector("#matrixB").value);
    let html = "";
    if (operation === "transpose") {
      html = `<div><span>Transpose Aᵀ</span><pre>${matrixToText(matrixTranspose(a))}</pre></div>`;
    } else if (operation === "add") {
      html = `<div><span>A + B</span><pre>${matrixToText(matrixAdd(a, b()))}</pre></div>`;
    } else if (operation === "multiply") {
      html = `<div><span>A × B</span><pre>${matrixToText(matrixMultiply(a, b()))}</pre></div>`;
    } else if (operation === "determinant") {
      if (a.length !== a[0].length) throw new Error("Determinant needs a square matrix");
      const reduced = matrixRref(a);
      html = `<div><span>det(A)</span><pre>${formatNumber(reduced.determinant)}</pre></div>`;
    } else if (operation === "rank") {
      const reduced = matrixRref(a);
      html = `<div><span>rank(A)</span><pre>${reduced.rank}</pre></div>`;
    } else if (operation === "rref") {
      const reduced = matrixRref(a);
      const steps = reduced.steps.map(step => `<div class="math-step"><span>after pivot column ${step.column + 1}</span><pre>${matrixToText(step.matrix)}</pre></div>`).join("");
      html = `<div><span>Gaussian elimination (RREF) · rank ${reduced.rank}${reduced.determinant !== null ? ` · det ${formatNumber(reduced.determinant)}` : ""}</span><pre>${matrixToText(reduced.matrix)}</pre>${steps}</div>`;
    } else if (operation === "eigen") {
      const eigen = eigenDecomposition(a);
      const degree = eigen.characteristicPolynomial.length - 1;
      const polynomial = eigen.characteristicPolynomial.map((value, index) => {
        const power = degree - index;
        const absValue = formatNumber(Math.abs(value));
        const lead = index === 0 ? (value < 0 ? "−" : "") : (value < 0 ? " − " : " + ");
        if (power === 0) return `${lead}${absValue}`;
        const term = Math.abs(value) === 1 ? "" : `${absValue}·`;
        return `${lead}${term}λ${power > 1 ? `^${power}` : ""}`;
      }).join("");
      const eigenvalues = eigen.eigenvalues.map(value => formatComplex(value)).join(", ");
      const vectors = eigen.allReal ? eigen.eigenvectors.map(item => `<div class="math-step"><span>λ = ${formatComplex({ re: item.value, im: 0 })} · eigenvector</span><pre>${matrixToText([item.vector])}</pre></div>`).join("") : `<div class="math-step"><span>Eigenvectors</span><pre>Complex eigenvalues: eigenvectors are not shown.</pre></div>`;
      html = `<div><span>Characteristic polynomial</span><pre>${polynomial}</pre></div><div><span>Eigenvalues</span><pre>${eigenvalues}</pre></div>${vectors}`;
    }
    output.innerHTML = html;
  } catch (error) {
    output.innerHTML = `<div class="notice"><strong>Input error</strong>${error.message}</div>`;
  }
}

function parsePolynomialInput(text) {
  const values = String(text).trim().split(/[,\s]+/).filter(Boolean).map(Number);
  if (!values.length || values.some(value => !Number.isFinite(value))) throw new Error("Enter numeric coefficients");
  if (values.every(value => Math.abs(value) < 1e-14)) throw new Error("Polynomial cannot be all zero");
  return values;
}

function runPolynomialOperation(operation) {
  const output = document.querySelector("#polyResult");
  try {
    const coefficients = parsePolynomialInput(document.querySelector("#polyInput").value);
    const point = Number(document.querySelector("#polyPoint").value);
    const degree = coefficients.length - 1;
    if (operation === "evaluate") {
      if (!Number.isFinite(point)) throw new Error("Enter a numeric value");
      let value = 0;
      for (const coefficient of coefficients) value = value * point + coefficient;
      output.innerHTML = `<div><span>p(${formatNumber(point)})</span><pre>${formatNumber(value, 6)}</pre></div>`;
    } else if (operation === "divide") {
      if (!Number.isFinite(point)) throw new Error("Enter a numeric value");
      const division = syntheticDivision(coefficients, point);
      output.innerHTML = `<div><span>p(x) = (x − ${formatNumber(point)}) · q(x) + r</span><pre>q(x) = ${polynomialText(division.quotient)}\nr = ${formatNumber(division.remainder, 6)}</pre></div>`;
    } else if (operation === "relations") {
      if (degree < 1) throw new Error("Polynomial must have degree at least 1");
      const sum = -coefficients[1] / coefficients[0];
      const product = ((degree % 2 ? -1 : 1) * coefficients[degree]) / coefficients[0];
      output.innerHTML = `<div><span>Degree ${degree}</span><pre>${polynomialText(coefficients)}</pre></div><div><span>Vieta relations</span><pre>sum of roots = −a₁/a₀ = ${formatNumber(sum, 6)}\nproduct of roots = ${degree % 2 ? "−" : ""}aₙ/a₀ = ${formatNumber(product, 6)}</pre></div>`;
    } else if (operation === "roots") {
      if (degree < 1) throw new Error("Polynomial must have degree at least 1");
      const roots = polynomialRoots(coefficients).sort((a, b) => (Math.abs(a.im) < 1e-6 ? 0 : 1) - (Math.abs(b.im) < 1e-6 ? 0 : 1) || a.re - b.re);
      const list = roots.map((root, index) => `x${index + 1} = ${formatComplex(root, 6)}`).join("\n");
      output.innerHTML = `<div><span>Roots (${roots.length})</span><pre>${list}</pre></div>`;
    }
  } catch (error) {
    output.innerHTML = `<div class="notice"><strong>Input error</strong>${error.message}</div>`;
  }
}

document.querySelector("#nav").addEventListener("click", event => {
  const button = event.target.closest("[data-page]");
  if (button) renderPage(button.dataset.page);
});
document.querySelector("#collapseButton").addEventListener("click", () => sidebar.classList.toggle("collapsed"));
document.querySelector("#mobileMenu").addEventListener("click", () => sidebar.classList.toggle("mobile-open"));
document.querySelector("#themeButton").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("visionmatrix-theme", document.body.classList.contains("dark") ? "dark" : "light");
});
if (localStorage.getItem("visionmatrix-theme") === "dark") document.body.classList.add("dark");

apiStatus();
setInterval(apiStatus, 15000);
renderPage("dashboard");
