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
        <div class="section-card-body"><div class="empty"><strong>Activity chart ready</strong>${data.total_images_processed ? "Results are loaded from SQLite." : "Process an image to generate activity."}</div></div>
      </section>
    </div>`;
}

function metric(label, value) {
  return `<article class="card metric-card"><span>${label}</span><strong>${value}</strong><small>LIVE / LOCAL DATABASE</small></article>`;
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
  if (!response.ok) throw new Error(await response.text());
  const data = await response.json();
  const download = await fetch(`${API}${data.download_url}`);
  setCanvasOutput(await download.blob());
  const engine = document.querySelector("#engineInfo");
  engine.textContent = `K ${data.k} · PSNR ${data.psnr.toFixed(2)}`;
  toast(`SVD complete · PSNR ${data.psnr.toFixed(2)} dB`);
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
  breadcrumb.textContent = `WORKSPACE / ${pageNames[name].toUpperCASE?.() ?? pageNames[name].toUpperCase()}`;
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
      controls: `<div class="field"><label for="rank">Rank K <span id="rankValue">20</span></label><input id="rank" type="range" min="1" max="100" value="20"></div><div class="field"><label for="svdMode">Decomposition mode</label><select id="svdMode"><option value="${mode}">${mode === "rgb" ? "RGB channel-wise" : "Grayscale"}</select></div><div class="analysis-grid" id="svdInfo"><div><span>Formula</span><strong>Aₖ=UₖΣₖVᵀₖ</strong></div><div><span>Storage</span><strong>U + Σ + Vᵀ</strong></div></div>`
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
    page.innerHTML = `${header("Mathematical Lab","Interactive image and linear algebra tools")}
      <div class="grid-2"><section class="section-card"><div class="section-card-header"><h2>10-module curriculum</h2></div><div class="section-card-body"><table class="table"><tbody>${[
        "Foundations","Vector Spaces","Matrices","Linear Transformations","Linear Systems","Eigenvalues and Eigenvectors","Theory of Equations I","Theory of Equations II","Reciprocal Equations","Singular Value Decomposition"
      ].map((item,i)=>`<tr><td>${i+1}</td><td>${item}</td></tr>`).join("")}</tbody></table></div></section>
      <section class="section-card"><div class="section-card-header"><h2>Matrix calculator</h2></div><div class="section-card-body"><div class="field"><label>Comma-separated matrix</label><input id="matrixInput" value="1,2,3;4,5,6;7,8,10"></div><button class="primary-button" id="matrixButton" style="margin-top:10px">Calculate determinant</button><div id="matrixResult" style="margin-top:12px;font-family:'IBM Plex Mono';font-size:11px"></div></div></section></div>`;
    document.querySelector("#matrixButton").addEventListener("click", () => {
      try {
        const rows = document.querySelector("#matrixInput").value.split(";").map(row => row.split(",").map(Number));
        if (rows.length !== 3 || rows.some(row => row.length !== 3)) throw new Error();
        const a=rows[0][0],b=rows[0][1],c=rows[0][2],d=rows[1][0],e=rows[1][1],f=rows[1][2],g=rows[2][0],h=rows[2][1],i=rows[2][2];
        const det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
        document.querySelector("#matrixResult").textContent=`det(A) = ${det}`;
      } catch { document.querySelector("#matrixResult").textContent="Enter a valid 3×3 matrix."; }
    });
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
  page.innerHTML = `${header("Experiment History","Persistent SQLite experiment records")}
    <section class="section-card"><div class="section-card-header"><h2>Stored records</h2></div><div class="section-card-body"><table class="table"><thead><tr><th>ID</th><th>Operation</th><th>Algorithm</th><th>Time</th><th>PSNR</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  document.querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", async () => {
    await fetch(`${API}/api/experiments/${button.dataset.delete}`, { method:"DELETE" });
    toast("Experiment deleted");
    await historyPage();
  }));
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
