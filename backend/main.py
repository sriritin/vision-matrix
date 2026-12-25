import io
import json
import os
import time
import uuid
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from PIL import Image, ImageEnhance
from scipy import signal
from skimage.metrics import peak_signal_noise_ratio, structural_similarity
from sqlalchemy import Column, Float, Integer, String, Text, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker


ROOT = Path(__file__).resolve().parent.parent
configured_storage = os.getenv("STORAGE_PATH")
STORAGE = Path(configured_storage) if configured_storage else ROOT / "storage"
if not STORAGE.is_absolute():
    STORAGE = ROOT / STORAGE
UPLOADS = STORAGE / "uploads"
OUTPUTS = STORAGE / "outputs"
STORAGE.mkdir(exist_ok=True)
UPLOADS.mkdir(exist_ok=True)
OUTPUTS.mkdir(exist_ok=True)

database_url = os.getenv("DATABASE_URL", f"sqlite:///{ROOT / 'visionmatrix.db'}")
if database_url.startswith("postgres://"):
    database_url = "postgresql://" + database_url[len("postgres://"):]
if database_url.startswith("postgresql://") and "+psycopg" not in database_url:
    database_url = database_url.replace("postgresql://", "postgresql+psycopg://", 1)
engine_kwargs = {"connect_args": {"check_same_thread": False}} if database_url.startswith("sqlite") else {}
engine = create_engine(database_url, **engine_kwargs)
Base = declarative_base()


class Experiment(Base):
    __tablename__ = "experiments"
    id = Column(Integer, primary_key=True)
    experiment_id = Column(String(64), unique=True, index=True)
    operation = Column(String(64))
    algorithm = Column(String(64))
    parameters = Column(Text)
    processing_time = Column(Float)
    psnr = Column(Float, nullable=True)
    ssim = Column(Float, nullable=True)
    source_path = Column(Text)
    output_path = Column(Text)
    created_at = Column(Float)


Base.metadata.create_all(engine)
Session = sessionmaker(bind=engine)

app = FastAPI(title="VisionMatrix 4.0", version="4.0")
cors_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins or ["http://localhost:5500", "http://127.0.0.1:5500"],
    allow_credentials=bool(cors_origins),
    allow_methods=["*"],
    allow_headers=["*"],
)


def read_upload(file: UploadFile) -> tuple[np.ndarray, str]:
    allowed = {"image/jpeg", "image/png", "image/webp"}
    if file.content_type not in allowed:
        raise HTTPException(400, "Only JPG, PNG and WebP images are supported")
    content = file.file.read()
    if not content:
        raise HTTPException(400, "The uploaded file is empty")
    if len(content) > 25 * 1024 * 1024:
        raise HTTPException(413, "Maximum upload size is 25 MB")
    try:
        with Image.open(io.BytesIO(content)) as opened:
            if opened.width * opened.height > 50_000_000:
                raise HTTPException(413, "Maximum decoded image size is 50 megapixels")
            pil = opened.convert("RGB")
    except Exception as exc:
        raise HTTPException(400, "Corrupted or unsupported image") from exc
    image = cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)
    return image, file.filename or "image"


def save_image(image: np.ndarray, prefix: str) -> tuple[str, Path]:
    experiment_id = uuid.uuid4().hex
    path = OUTPUTS / f"{prefix}-{experiment_id}.png"
    cv2.imwrite(str(path), image)
    return experiment_id, path


def degrade_image(image: np.ndarray, kind: str, strength: float) -> np.ndarray:
    if kind not in {"blur", "gaussian-noise", "salt-pepper", "brightness"}:
        raise ValueError("Unsupported degradation kind")
    if not 0 <= strength <= 2:
        raise ValueError("Strength must be between 0 and 2")

    if kind == "blur":
        kernel = max(3, int(round(3 + strength * 8)))
        if kernel % 2 == 0:
            kernel += 1
        return cv2.GaussianBlur(image, (kernel, kernel), 0)
    if kind == "gaussian-noise":
        noise = np.random.normal(0, 8 * strength, image.shape).astype(np.float32)
        return np.clip(image.astype(np.float32) + noise, 0, 255).astype(np.uint8)
    if kind == "salt-pepper":
        output = image.copy()
        probability = min(0.35, 0.02 * strength)
        mask = np.random.random(image.shape[:2])
        output[mask < probability / 2] = 0
        output[mask > 1 - probability / 2] = 255
        return output

    adjusted = np.clip(image.astype(np.float32) * (1 + 0.35 * strength), 0, 255)
    return adjusted.astype(np.uint8)


def autopsy_image(reference: np.ndarray, processed: np.ndarray) -> dict:
    reference_valid = reference.shape == processed.shape
    result = {
        "reference_valid": reference_valid,
        "changed_pixel_percentage": 0.0,
        "laplacian_variance": 0.0,
        "mse": None,
        "psnr": None,
        "ssim": None,
    }
    if not reference_valid:
        return result

    residual = processed.astype(np.float32) - reference.astype(np.float32)
    mse = float(np.mean(residual ** 2))
    gray = cv2.cvtColor(processed, cv2.COLOR_BGR2GRAY)
    result["changed_pixel_percentage"] = float(np.mean(np.any(residual != 0, axis=2)) * 100)
    result["laplacian_variance"] = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    result["mse"] = mse
    result["psnr"] = float("inf") if mse == 0 else float(peak_signal_noise_ratio(reference, processed, data_range=255))
    result["ssim"] = float(structural_similarity(
        cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY),
        cv2.cvtColor(processed, cv2.COLOR_BGR2GRAY),
        data_range=255,
    ))
    return result


def frontier_sweep(image: np.ndarray, algorithm: str, start: float, end: float, count: int) -> list[dict]:
    if algorithm != "gaussian":
        raise ValueError("Unsupported frontier algorithm")
    if not 0.1 <= start <= 5 or not 0.1 <= end <= 5 or end < start:
        raise ValueError("Invalid strength range")
    if count < 2 or count > 20:
        raise ValueError("Count must be between 2 and 20")

    strengths = np.linspace(start, end, count)
    points = []
    for strength in strengths:
        started = time.perf_counter()
        kernel = max(3, int(round(strength * 3)))
        if kernel % 2 == 0:
            kernel += 1
        blurred = cv2.GaussianBlur(image, (kernel, kernel), 0)
        output = cv2.addWeighted(
            image,
            1.0 + 0.35 * float(strength),
            blurred,
            -0.35 * float(strength),
            0,
        )
        mse = float(np.mean((image.astype(np.float32) - output.astype(np.float32)) ** 2))
        points.append({
            "parameter": round(float(strength), 10),
            "mse": mse,
            "psnr": float("inf") if mse == 0 else float(peak_signal_noise_ratio(image, output, data_range=255)),
            "processing_time": time.perf_counter() - started,
        })
    return points


def encode_png(image: np.ndarray) -> StreamingResponse:
    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    pil = Image.fromarray(rgb)
    buffer = io.BytesIO()
    pil.save(buffer, format="PNG")
    buffer.seek(0)
    return StreamingResponse(buffer, media_type="image/png")


@app.get("/api/health")
def health():
    database_status = "connected"
    storage_status = "ready" if UPLOADS.is_dir() and OUTPUTS.is_dir() else "unavailable"
    try:
        with engine.connect() as connection:
            connection.exec_driver_sql("SELECT 1")
    except Exception:
        database_status = "unavailable"
    status = "ok" if database_status == "connected" and storage_status == "ready" else "degraded"
    return {
        "status": status,
        "database": database_status,
        "storage": storage_status,
        "engine": "opencv",
    }


@app.get("/health")
def public_health():
    return health()


@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...)):
    image, filename = read_upload(file)
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    laplacian = cv2.Laplacian(gray, cv2.CV_64F)
    noise = float(np.mean(cv2.absdiff(gray, cv2.GaussianBlur(gray, (3, 3), 0))))
    mean = float(np.mean(gray))
    contrast = float(np.std(gray))
    sharpness = float(laplacian.var())
    blur_score = 1.0 / (1.0 + sharpness / 100.0)
    return {
        "filename": filename,
        "dimensions": {"width": image.shape[1], "height": image.shape[0]},
        "format": filename.rsplit(".", 1)[-1].upper(),
        "color_mode": "RGB",
        "file_size": file.size or 0,
        "brightness": round(mean, 2),
        "contrast": round(contrast, 2),
        "sharpness": round(sharpness, 2),
        "noise_estimate": round(noise, 2),
        "blur_estimate": round(blur_score, 4),
        "recommendation": "Light denoising and unsharp masking" if noise > 3 else "Unsharp masking or CLAHE",
    }


def depixelize_image(image: np.ndarray, scale: int, strength: float) -> np.ndarray:
    """Reduce visible block artifacts and upscale without inventing image detail."""
    height, width = image.shape[:2]
    prepared = image
    if strength > 0:
        # Smooth block boundaries before enlargement so interpolation does not
        # magnify them. Bilateral filtering limits damage to strong edges.
        smooth = cv2.bilateralFilter(
            image,
            d=5,
            sigmaColor=8 + strength * 10,
            sigmaSpace=3 + strength * 2,
        )
        amount = min(0.35, strength * 0.15)
        prepared = cv2.addWeighted(image, 1.0 - amount, smooth, amount, 0)
    return cv2.resize(prepared, (width * scale, height * scale), interpolation=cv2.INTER_CUBIC)


@app.post("/api/depixelize")
async def depixelize(
    file: UploadFile = File(...),
    scale: int = Form(2),
    strength: float = Form(1.0),
):
    image, filename = read_upload(file)
    if scale not in {2, 3, 4}:
        raise HTTPException(422, "Scale must be 2, 3, or 4")
    if not 0 <= strength <= 2:
        raise HTTPException(422, "Strength must be between 0 and 2")
    height, width = image.shape[:2]
    if width * scale > 12000 or height * scale > 12000 or width * height * scale * scale > 25_000_000:
        raise HTTPException(413, "Scaled output exceeds the safe 25-megapixel output limit")

    started = time.perf_counter()
    output = depixelize_image(image, scale, strength)
    experiment_id, path = save_image(output, "depixelized")
    elapsed = time.perf_counter() - started

    with Session() as db:
        db.add(Experiment(
            experiment_id=experiment_id,
            operation="depixelization",
            algorithm="cubic upscale + bilateral artifact reduction",
            parameters=json.dumps({"scale": scale, "strength": strength}),
            processing_time=elapsed,
            source_path=filename,
            output_path=str(path),
            created_at=time.time(),
        ))
        db.commit()
    return {
        "experiment_id": experiment_id,
        "processing_time": elapsed,
        "method": "Cubic interpolation with edge-preserving artifact reduction",
        "dimensions": {"width": width * scale, "height": height * scale},
        "detail_recovery_claim": False,
        "note": "Reduces visible pixel blocks and enlarges the image; missing source detail cannot be recovered.",
        "download_url": f"/api/download/{experiment_id}",
    }


@app.post("/api/restoration")
async def restoration(
    file: UploadFile = File(...),
    algorithm: str = Form("gaussian"),
    strength: float = Form(1.0),
):
    image, filename = read_upload(file)
    strength = float(np.clip(strength, 0.1, 5.0))
    start = time.perf_counter()
    if algorithm == "median":
        k = max(3, int(2 * strength + 1))
        if k % 2 == 0:
            k += 1
        output = cv2.medianBlur(image, k)
    elif algorithm == "bilateral":
        output = cv2.bilateralFilter(image, 9, 75 * strength, 75 * strength)
    elif algorithm == "laplacian":
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        lap = cv2.Laplacian(gray, cv2.CV_16S)
        gray = cv2.convertScaleAbs(gray - strength * lap)
        output = cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
    elif algorithm == "clahe":
        lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
        channel, a, b = cv2.split(lab)
        channel = cv2.createCLAHE(clipLimit=1.0 + strength, tileGridSize=(8, 8)).apply(channel)
        output = cv2.cvtColor(cv2.merge((channel, a, b)), cv2.COLOR_LAB2BGR)
    elif algorithm == "histogram":
        output = np.empty_like(image)
        for channel in range(3):
            output[:, :, channel] = cv2.equalizeHist(image[:, :, channel])
    elif algorithm == "wiener":
        kernel = np.ones((5, 5), np.float32) / 25
        output = np.empty_like(image)
        for channel in range(3):
            deconvolved = signal.wiener(image[:, :, channel], (5, 5))
            output[:, :, channel] = np.clip(deconvolved * 255 if deconvolved.max() <= 1 else deconvolved, 0, 255).astype(np.uint8)
    else:
        kernel = int(max(3, round(strength * 3)))
        if kernel % 2 == 0:
            kernel += 1
        blurred = cv2.GaussianBlur(image, (kernel, kernel), 0)
        output = cv2.addWeighted(image, 1.0 + 0.35 * strength, blurred, -0.35 * strength, 0)

    experiment_id, path = save_image(output, "restoration")
    elapsed = time.perf_counter() - start
    with Session() as db:
        db.add(Experiment(
            experiment_id=experiment_id,
            operation="restoration",
            algorithm=algorithm,
            parameters=json.dumps({"strength": strength}),
            processing_time=elapsed,
            source_path=filename,
            output_path=str(path),
            created_at=time.time(),
        ))
        db.commit()
    return {"experiment_id": experiment_id, "processing_time": elapsed, "download_url": f"/api/download/{experiment_id}"}


@app.post("/api/degrade")
async def degrade(
    file: UploadFile = File(...),
    kind: str = Form("blur"),
    strength: float = Form(1.0),
):
    image, filename = read_upload(file)
    try:
        output = degrade_image(image, kind, float(strength))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc

    started = time.perf_counter()
    experiment_id, path = save_image(output, "degraded")
    elapsed = time.perf_counter() - started
    with Session() as db:
        db.add(Experiment(
            experiment_id=experiment_id,
            operation="degradation",
            algorithm=kind,
            parameters=json.dumps({"strength": float(strength)}),
            processing_time=elapsed,
            source_path=filename,
            output_path=str(path),
            created_at=time.time(),
        ))
        db.commit()
    return {
        "experiment_id": experiment_id,
        "processing_time": elapsed,
        "download_url": f"/api/download/{experiment_id}",
    }


@app.post("/api/autopsy")
async def autopsy(
    file: UploadFile = File(...),
    reference: UploadFile = File(...),
):
    processed, _ = read_upload(file)
    reference_image, _ = read_upload(reference)
    report = autopsy_image(reference_image, processed)
    if not report["reference_valid"]:
        return report

    residual = np.clip(np.abs(processed.astype(np.float32) - reference_image.astype(np.float32)).mean(axis=2) * 3, 0, 255)
    heatmap = cv2.applyColorMap(residual.astype(np.uint8), cv2.COLORMAP_JET)
    _, path = save_image(heatmap, "autopsy")
    report["heatmap_url"] = f"/api/file/{path.name}"
    return report


@app.post("/api/frontier")
async def frontier(
    file: UploadFile = File(...),
    start: float = Form(0.1),
    end: float = Form(5.0),
    count: int = Form(5),
):
    image, _ = read_upload(file)
    try:
        points = frontier_sweep(image, "gaussian", float(start), float(end), int(count))
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return {"algorithm": "gaussian", "points": points}


@app.post("/api/svd")
async def svd(file: UploadFile = File(...), k: int = Form(20), mode: str = Form("grayscale")):
    image, filename = read_upload(file)
    height, width = image.shape[:2]
    if k < 1:
        raise HTTPException(422, "K must be at least 1")
    if k > min(height, width):
        raise HTTPException(422, f"K cannot exceed {min(height, width)}")
    start = time.perf_counter()
    if mode == "rgb":
        reconstructed = np.empty_like(image)
        singular_values = []
        energy = []
        for channel in range(3):
            matrix = image[:, :, channel].astype(np.float32)
            u, s, vt = np.linalg.svd(matrix, full_matrices=False)
            singular_values.append(s.tolist())
            rank = min(k, len(s))
            reconstructed[:, :, channel] = np.clip(u[:, :rank] @ np.diag(s[:rank]) @ vt[:rank, :], 0, 255)
            energy.append(float(np.sum(s[:rank] ** 2) / np.sum(s ** 2)))
        frobenius_error = float(np.linalg.norm(image.astype(np.float32) - reconstructed.astype(np.float32)))
    else:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY).astype(np.float32)
        u, s, vt = np.linalg.svd(gray, full_matrices=False)
        rank = min(k, len(s))
        approximation = u[:, :rank] @ np.diag(s[:rank]) @ vt[:rank, :]
        reconstructed = cv2.cvtColor(np.clip(approximation, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
        singular_values = [s.tolist()]
        energy = [float(np.sum(s[:rank] ** 2) / np.sum(s ** 2))]
        frobenius_error = float(np.linalg.norm(gray - approximation))

    experiment_id, path = save_image(reconstructed, "svd")
    elapsed = time.perf_counter() - start
    psnr_value = peak_signal_noise_ratio(image, reconstructed, data_range=255)
    ssim_value = structural_similarity(image, reconstructed, channel_axis=2, data_range=255)
    with Session() as db:
        db.add(Experiment(
            experiment_id=experiment_id,
            operation="svd",
            algorithm=f"SVD {mode}",
            parameters=json.dumps({"k": k, "mode": mode}),
            processing_time=elapsed,
            psnr=float(psnr_value),
            ssim=float(ssim_value),
            source_path=filename,
            output_path=str(path),
            created_at=time.time(),
        ))
        db.commit()
    return {
        "experiment_id": experiment_id,
        "k": k,
        "mode": mode,
        "energy_retention": energy,
        "frobenius_error": frobenius_error,
        "psnr": float(psnr_value),
        "ssim": float(ssim_value),
        "singular_values_preview": singular_values[0][:50],
        "download_url": f"/api/download/{experiment_id}",
    }


@app.get("/api/download/{experiment_id}")
def download(experiment_id: str):
    with Session() as db:
        record = db.query(Experiment).filter(Experiment.experiment_id == experiment_id).first()
    if not record:
        raise HTTPException(404, "Experiment not found")
    path = Path(record.output_path)
    if not path.is_file():
        raise HTTPException(404, "Output file missing")
    return FileResponse(path, media_type="image/png", filename=f"{experiment_id}.png")


@app.get("/api/file/{filename}")
def download_file(filename: str):
    path = OUTPUTS / Path(filename).name
    if not path.is_file():
        raise HTTPException(404, "File not found")
    return FileResponse(path, media_type="image/png", filename=path.name)


@app.get("/api/experiments")
def experiments():
    with Session() as db:
        records = db.query(Experiment).order_by(Experiment.created_at.desc()).limit(100).all()
    return [
        {
            "experiment_id": row.experiment_id,
            "operation": row.operation,
            "algorithm": row.algorithm,
            "parameters": json.loads(row.parameters),
            "processing_time": row.processing_time,
            "psnr": row.psnr,
            "ssim": row.ssim,
            "source_path": row.source_path,
            "created_at": row.created_at,
        }
        for row in records
    ]


@app.delete("/api/experiments/{experiment_id}")
def delete_experiment(experiment_id: str):
    with Session() as db:
        record = db.query(Experiment).filter(Experiment.experiment_id == experiment_id).first()
        if not record:
            raise HTTPException(404, "Experiment not found")
        path = Path(record.output_path)
        if path.is_file():
            path.unlink()
        db.delete(record)
        db.commit()
    return {"deleted": experiment_id}


@app.get("/api/dashboard")
def dashboard():
    with Session() as db:
        records = db.query(Experiment).order_by(Experiment.created_at.desc()).all()
    restoration_count = sum(row.operation == "restoration" for row in records)
    svd_count = sum(row.operation == "svd" for row in records)
    processing_times = [row.processing_time for row in records if row.processing_time is not None]
    return {
        "total_images_processed": len(records),
        "restoration_experiments": restoration_count,
        "svd_experiments": svd_count,
        "datasets": 0,
        "average_processing_time": sum(processing_times) / len(processing_times) if processing_times else 0,
        "recent": [
            {"experiment_id": row.experiment_id, "operation": row.operation, "algorithm": row.algorithm,
             "created_at": row.created_at, "psnr": row.psnr, "ssim": row.ssim}
            for row in records[:8]
        ],
    }
