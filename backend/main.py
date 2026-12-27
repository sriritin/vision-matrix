import io
import json
import logging
import os
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from PIL import Image
from scipy import signal
from skimage.metrics import peak_signal_noise_ratio, structural_similarity
from sqlalchemy import text

from backend.database import Base, Experiment, Session, StoredFile, database_url, engine, normalize_database_url  # noqa: F401

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
logger = logging.getLogger("visionmatrix")

ROOT = Path(__file__).resolve().parent.parent
ENVIRONMENT = os.getenv("ENVIRONMENT", "local").strip().lower()
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_SIZE", str(25 * 1024 * 1024)))
MAX_DECODED_PIXELS = int(os.getenv("MAX_IMAGE_PIXELS", "50000000"))
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}

configured_storage = os.getenv("STORAGE_PATH")
STORAGE = Path(configured_storage) if configured_storage else ROOT / "storage"
if not STORAGE.is_absolute():
    STORAGE = ROOT / STORAGE
UPLOADS = STORAGE / "uploads"
OUTPUTS = STORAGE / "outputs"
UPLOADS.mkdir(parents=True, exist_ok=True)
OUTPUTS.mkdir(parents=True, exist_ok=True)


class LocalStorage:
    """Local disk storage. Works for development and Render persistent disks."""

    name = "local"

    def __init__(self, base: Path):
        self.base = base

    def _path(self, key: str) -> Path:
        return self.base / key

    def save(self, key: str, data: bytes) -> None:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def read(self, key: str) -> bytes | None:
        path = self._path(key)
        return path.read_bytes() if path.is_file() else None

    def delete(self, key: str) -> None:
        path = self._path(key)
        if path.is_file():
            path.unlink()

    def ready(self) -> bool:
        return UPLOADS.is_dir() and OUTPUTS.is_dir()


class S3Storage:
    """S3-compatible object storage (Cloudflare R2, AWS S3, Supabase, Tigris, MinIO)."""

    name = "s3"

    def __init__(self, bucket: str, prefix: str, endpoint_url: str, region: str, access_key: str, secret_key: str):
        import boto3

        self.bucket = bucket
        self.prefix = prefix.strip("/")
        kwargs = {}
        if endpoint_url:
            kwargs["endpoint_url"] = endpoint_url
        if region:
            kwargs["region_name"] = region
        if access_key and secret_key:
            kwargs["aws_access_key_id"] = access_key
            kwargs["aws_secret_access_key"] = secret_key
        self.client = boto3.client("s3", **kwargs)

    def _key(self, key: str) -> str:
        return f"{self.prefix}/{key}" if self.prefix else key

    def save(self, key: str, data: bytes) -> None:
        self.client.put_object(Bucket=self.bucket, Key=self._key(key), Body=data, ContentType="image/png")

    def read(self, key: str) -> bytes | None:
        try:
            response = self.client.get_object(Bucket=self.bucket, Key=self._key(key))
            return response["Body"].read()
        except Exception as exc:
            status = getattr(exc, "response", {}).get("ResponseMetadata", {}).get("HTTPStatusCode")
            if status == 404:
                return None
            raise

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=self._key(key))

    def ready(self) -> bool:
        try:
            self.client.list_objects_v2(Bucket=self.bucket, MaxKeys=1)
            return True
        except Exception:
            logger.exception("Object storage health check failed")
            return False


class DbStorage:
    """Database-backed storage. Keeps result images across restarts on hosts without a disk."""

    name = "db"

    def save(self, key: str, data: bytes) -> None:
        with Session() as session:
            record = session.get(StoredFile, key)
            if record is None:
                record = StoredFile(key=key)
                session.add(record)
            record.data = data
            record.size = len(data)
            record.created_at = time.time()
            session.commit()

    def read(self, key: str) -> bytes | None:
        with Session() as session:
            record = session.get(StoredFile, key)
            return bytes(record.data) if record is not None else None

    def delete(self, key: str) -> None:
        with Session() as session:
            record = session.get(StoredFile, key)
            if record is not None:
                session.delete(record)
                session.commit()

    def ready(self) -> bool:
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT key FROM stored_files LIMIT 1"))
            return True
        except Exception:
            logger.exception("Database storage health check failed")
            return False


S3_BUCKET = os.getenv("S3_BUCKET", "").strip()
STORAGE_MODE = os.getenv("STORAGE_BACKEND", "auto").strip().lower()
if STORAGE_MODE not in {"auto", "local", "db", "s3"}:
    logger.warning("Unknown STORAGE_BACKEND=%r; falling back to auto", STORAGE_MODE)
    STORAGE_MODE = "auto"

if STORAGE_MODE in {"auto", "s3"} and S3_BUCKET:
    try:
        STORAGE_BACKEND = S3Storage(
            bucket=S3_BUCKET,
            prefix=os.getenv("S3_PREFIX", "visionmatrix"),
            endpoint_url=os.getenv("S3_ENDPOINT_URL", "").strip(),
            region=os.getenv("S3_REGION", "").strip(),
            access_key=os.getenv("S3_ACCESS_KEY_ID", "").strip(),
            secret_key=os.getenv("S3_SECRET_ACCESS_KEY", "").strip(),
        )
    except Exception:
        logger.exception("S3 storage could not be configured")
        STORAGE_BACKEND = None
elif STORAGE_MODE == "s3":
    logger.warning("STORAGE_BACKEND=s3 but S3_BUCKET is not set")
    STORAGE_BACKEND = None
else:
    STORAGE_BACKEND = None

if STORAGE_BACKEND is None:
    if STORAGE_MODE == "local":
        STORAGE_BACKEND = LocalStorage(STORAGE)
    elif STORAGE_MODE == "db" or not database_url.startswith("sqlite"):
        STORAGE_BACKEND = DbStorage()
    else:
        STORAGE_BACKEND = LocalStorage(STORAGE)


def init_db() -> None:
    try:
        Base.metadata.create_all(engine)
    except Exception:
        logger.exception("Database schema initialization failed")


def save_output_bytes(name: str, data: bytes) -> str:
    key = f"outputs/{name}"
    STORAGE_BACKEND.save(key, data)
    return key


def read_output(key_or_path: str) -> bytes | None:
    value = str(key_or_path)
    if value.startswith("outputs/"):
        return STORAGE_BACKEND.read(value)
    legacy = Path(value)
    if legacy.is_file():
        return legacy.read_bytes()
    candidate = OUTPUTS / Path(value).name
    return candidate.read_bytes() if candidate.is_file() else None


def delete_output(key_or_path: str) -> None:
    value = str(key_or_path)
    if value.startswith("outputs/"):
        STORAGE_BACKEND.delete(value)
        return
    legacy = Path(value)
    if legacy.is_file():
        legacy.unlink()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield
    engine.dispose()


app = FastAPI(title="VisionMatrix 4.0", version="4.0", lifespan=lifespan)

cors_origins = [origin.strip().rstrip("/") for origin in os.getenv("CORS_ORIGINS", "").split(",") if origin.strip()]
cors_origin_regex = os.getenv("CORS_ORIGIN_REGEX", "").strip() or None
if not cors_origins and not cors_origin_regex:
    if ENVIRONMENT == "production":
        logger.warning("CORS_ORIGINS is not set; cross-origin browser requests will be blocked")
    else:
        cors_origins = ["http://localhost:5500", "http://127.0.0.1:5500"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=cors_origin_regex,
    allow_credentials=bool(cors_origins),
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

MAX_REQUEST_BYTES = MAX_UPLOAD_BYTES * 2 + 1024 * 1024


@app.middleware("http")
async def security_and_limits(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_REQUEST_BYTES:
                return JSONResponse(status_code=413, content={"detail": "Request body is too large"})
        except ValueError:
            pass
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


def read_upload(file: UploadFile) -> tuple[np.ndarray, str]:
    if (file.content_type or "").lower() not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(400, "Only JPG, PNG and WebP images are supported")
    content = file.file.read(MAX_UPLOAD_BYTES + 1)
    if not content:
        raise HTTPException(400, "The uploaded file is empty")
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, f"Maximum upload size is {MAX_UPLOAD_BYTES // (1024 * 1024)} MB")
    try:
        with Image.open(io.BytesIO(content)) as opened:
            if opened.format not in ALLOWED_IMAGE_FORMATS:
                raise HTTPException(400, "Only JPG, PNG and WebP images are supported")
            if opened.width * opened.height > MAX_DECODED_PIXELS:
                raise HTTPException(413, "Maximum decoded image size is 50 megapixels")
            pil = opened.convert("RGB")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(400, "Corrupted or unsupported image") from exc
    image = cv2.cvtColor(np.array(pil), cv2.COLOR_RGB2BGR)
    return image, file.filename or "image"


def save_image(image: np.ndarray, prefix: str) -> tuple[str, str]:
    experiment_id = uuid.uuid4().hex
    success, buffer = cv2.imencode(".png", image)
    if not success:
        raise HTTPException(500, "Could not encode the output image")
    key = save_output_bytes(f"{prefix}-{experiment_id}.png", buffer.tobytes())
    return experiment_id, key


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
    psnr_value = float("inf") if mse == 0 else float(peak_signal_noise_ratio(reference, processed, data_range=255))
    result["psnr"] = psnr_value if np.isfinite(psnr_value) else None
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
        psnr_value = float("inf") if mse == 0 else float(peak_signal_noise_ratio(image, output, data_range=255))
        points.append({
            "parameter": round(float(strength), 10),
            "mse": mse,
            "psnr": psnr_value if np.isfinite(psnr_value) else None,
            "processing_time": time.perf_counter() - started,
        })
    return points


def svd_storage_analysis(height: int, width: int, channels: int, k: int) -> dict:
    """Storage cost of a rank-k SVD representation compared with the original matrix data."""
    original_values = height * width * channels
    compressed_values = k * (height + width + 1) * channels
    ratio = original_values / compressed_values if compressed_values else 0.0
    return {
        "rank": k,
        "original_values": original_values,
        "compressed_values": compressed_values,
        "compression_ratio": float(ratio),
        "storage_saved_percentage": float(max(0.0, (1 - compressed_values / original_values) * 100)),
    }


def decompose_svd(image: np.ndarray, mode: str) -> list[tuple[np.ndarray, np.ndarray, np.ndarray]]:
    if mode == "rgb":
        return [
            np.linalg.svd(image[:, :, channel].astype(np.float32), full_matrices=False)
            for channel in range(3)
        ]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY).astype(np.float32)
    return [np.linalg.svd(gray, full_matrices=False)]


def reconstruct_svd(
    image: np.ndarray,
    k: int,
    mode: str,
    decomposition: list[tuple[np.ndarray, np.ndarray, np.ndarray]] | None = None,
) -> dict:
    height, width = image.shape[:2]
    max_rank = min(height, width)
    k = max(1, min(int(k), max_rank))
    if decomposition is None:
        decomposition = decompose_svd(image, mode)

    channels = 3 if mode == "rgb" else 1
    singular_values: list[list[float]] = []
    energy: list[float] = []
    reconstructed = np.empty_like(image) if mode == "rgb" else None

    for index, (u, s, vt) in enumerate(decomposition):
        rank = min(k, len(s))
        approximation = u[:, :rank] @ np.diag(s[:rank]) @ vt[:rank, :]
        singular_values.append(s.tolist())
        total_energy = float(np.sum(s ** 2))
        energy.append(float(np.sum(s[:rank] ** 2) / total_energy) if total_energy else 0.0)
        if mode == "rgb":
            reconstructed[:, :, index] = np.clip(approximation, 0, 255)
        else:
            reconstructed = cv2.cvtColor(
                np.clip(approximation, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR
            )

    if mode == "rgb":
        reconstructed = np.clip(reconstructed, 0, 255).astype(np.uint8)

    diff = image.astype(np.float32) - reconstructed.astype(np.float32)
    mse = float(np.mean(diff ** 2))
    frobenius_error = float(np.linalg.norm(diff))
    raw_psnr = float("inf") if mse == 0 else float(peak_signal_noise_ratio(image, reconstructed, data_range=255))
    ssim_value = float(structural_similarity(image, reconstructed, channel_axis=2, data_range=255))

    return {
        "k": k,
        "mode": mode,
        "reconstructed": reconstructed,
        "energy_retention": energy,
        "frobenius_error": frobenius_error,
        "mse": mse,
        "psnr": raw_psnr if np.isfinite(raw_psnr) else None,
        "ssim": ssim_value,
        "singular_values_preview": [values[:200] for values in singular_values],
        "storage": svd_storage_analysis(height, width, channels, k),
    }


def record_experiment(
    experiment_id: str,
    operation: str,
    algorithm: str,
    parameters: dict,
    processing_time: float,
    source_path: str,
    output_path: str,
    psnr: float | None = None,
    ssim: float | None = None,
) -> None:
    try:
        with Session() as db:
            db.add(Experiment(
                experiment_id=experiment_id,
                operation=operation,
                algorithm=algorithm,
                parameters=json.dumps(parameters),
                processing_time=processing_time,
                psnr=psnr,
                ssim=ssim,
                source_path=source_path,
                output_path=output_path,
                created_at=time.time(),
            ))
            db.commit()
    except Exception:
        logger.exception("Could not persist experiment %s", experiment_id)
        raise HTTPException(503, "Database is unavailable")


def png_response(data: bytes, experiment_id: str) -> Response:
    return Response(
        content=data,
        media_type="image/png",
        headers={"Content-Disposition": f'attachment; filename="{experiment_id}.png"'},
    )


def database_healthy() -> bool:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True
    except Exception:
        logger.exception("Database health check failed")
        return False


def health_payload() -> dict:
    database_status = "connected" if database_healthy() else "unavailable"
    storage_status = "ready" if STORAGE_BACKEND.ready() else "unavailable"
    status = "ok" if database_status == "connected" and storage_status == "ready" else "degraded"
    return {
        "status": status,
        "database": database_status,
        "storage": storage_status,
        "storage_backend": STORAGE_BACKEND.name,
        "engine": "opencv",
        "environment": ENVIRONMENT,
    }


@app.get("/api/health")
def health():
    return health_payload()


@app.get("/health")
def public_health():
    return health_payload()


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

    record_experiment(
        experiment_id=experiment_id,
        operation="depixelization",
        algorithm="cubic upscale + bilateral artifact reduction",
        parameters={"scale": scale, "strength": strength},
        processing_time=elapsed,
        source_path=filename,
        output_path=path,
    )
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
        output = np.empty_like(image)
        for channel in range(3):
            deconvolved = signal.wiener(image[:, :, channel], (5, 5))
            output[:, :, channel] = np.clip(
                deconvolved * 255 if deconvolved.max() <= 1 else deconvolved, 0, 255
            ).astype(np.uint8)
    else:
        kernel = int(max(3, round(strength * 3)))
        if kernel % 2 == 0:
            kernel += 1
        blurred = cv2.GaussianBlur(image, (kernel, kernel), 0)
        output = cv2.addWeighted(image, 1.0 + 0.35 * strength, blurred, -0.35 * strength, 0)

    experiment_id, path = save_image(output, "restoration")
    elapsed = time.perf_counter() - start
    record_experiment(
        experiment_id=experiment_id,
        operation="restoration",
        algorithm=algorithm,
        parameters={"strength": strength},
        processing_time=elapsed,
        source_path=filename,
        output_path=path,
    )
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
    record_experiment(
        experiment_id=experiment_id,
        operation="degradation",
        algorithm=kind,
        parameters={"strength": float(strength)},
        processing_time=elapsed,
        source_path=filename,
        output_path=path,
    )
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
    report["heatmap_url"] = f"/api/file/{Path(path).name}"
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
    max_rank = min(height, width)
    if mode not in {"grayscale", "rgb"}:
        raise HTTPException(422, "Mode must be grayscale or rgb")
    if k < 1:
        raise HTTPException(422, "K must be at least 1")
    if k > max_rank:
        raise HTTPException(422, f"K cannot exceed {max_rank}")

    start = time.perf_counter()
    result = reconstruct_svd(image, k, mode)
    experiment_id, path = save_image(result["reconstructed"], "svd")
    elapsed = time.perf_counter() - start
    record_experiment(
        experiment_id=experiment_id,
        operation="svd",
        algorithm=f"SVD {mode}",
        parameters={"k": result["k"], "mode": mode},
        processing_time=elapsed,
        source_path=filename,
        output_path=path,
        psnr=result["psnr"],
        ssim=result["ssim"],
    )
    return {
        "experiment_id": experiment_id,
        "k": result["k"],
        "max_rank": max_rank,
        "mode": mode,
        "energy_retention": result["energy_retention"],
        "frobenius_error": result["frobenius_error"],
        "mse": result["mse"],
        "psnr": result["psnr"],
        "ssim": result["ssim"],
        "storage": result["storage"],
        "singular_values_preview": result["singular_values_preview"][0],
        "download_url": f"/api/download/{experiment_id}",
    }


@app.post("/api/svd/compare")
async def svd_compare(
    file: UploadFile = File(...),
    ranks: str = Form("5,20,50"),
    mode: str = Form("grayscale"),
):
    image, filename = read_upload(file)
    height, width = image.shape[:2]
    max_rank = min(height, width)
    if mode not in {"grayscale", "rgb"}:
        raise HTTPException(422, "Mode must be grayscale or rgb")

    parsed_ranks: list[int] = []
    for token in ranks.split(","):
        token = token.strip()
        if not token:
            continue
        try:
            value = int(token)
        except ValueError as exc:
            raise HTTPException(422, "Ranks must be comma-separated integers") from exc
        if value < 1 or value > max_rank:
            raise HTTPException(422, f"Each rank must be between 1 and {max_rank}")
        if value not in parsed_ranks:
            parsed_ranks.append(value)
    if not parsed_ranks:
        raise HTTPException(422, "Provide at least one rank")
    if len(parsed_ranks) > 8:
        raise HTTPException(422, "Compare at most 8 ranks at a time")

    decomposition = decompose_svd(image, mode)
    results = []
    for rank in sorted(parsed_ranks):
        started = time.perf_counter()
        result = reconstruct_svd(image, rank, mode, decomposition)
        experiment_id, path = save_image(result["reconstructed"], "svd-compare")
        elapsed = time.perf_counter() - started
        record_experiment(
            experiment_id=experiment_id,
            operation="svd-compare",
            algorithm=f"SVD {mode}",
            parameters={"k": result["k"], "mode": mode},
            processing_time=elapsed,
            source_path=filename,
            output_path=path,
            psnr=result["psnr"],
            ssim=result["ssim"],
        )
        results.append({
            "experiment_id": experiment_id,
            "k": result["k"],
            "energy_retention": result["energy_retention"],
            "frobenius_error": result["frobenius_error"],
            "mse": result["mse"],
            "psnr": result["psnr"],
            "ssim": result["ssim"],
            "storage": result["storage"],
            "download_url": f"/api/download/{experiment_id}",
        })
    return {"mode": mode, "max_rank": max_rank, "results": results}


@app.get("/api/download/{experiment_id}")
def download(experiment_id: str):
    with Session() as db:
        record = db.query(Experiment).filter(Experiment.experiment_id == experiment_id).first()
    if not record:
        raise HTTPException(404, "Experiment not found")
    data = read_output(record.output_path)
    if data is None:
        raise HTTPException(404, "Output file missing")
    return png_response(data, experiment_id)


@app.get("/api/file/{filename}")
def download_file(filename: str):
    safe_name = Path(filename).name
    data = read_output(f"outputs/{safe_name}")
    if data is None:
        raise HTTPException(404, "File not found")
    return Response(content=data, media_type="image/png")


@app.get("/api/experiments")
def experiments():
    with Session() as db:
        records = db.query(Experiment).order_by(Experiment.created_at.desc()).limit(100).all()
    return [
        {
            "experiment_id": row.experiment_id,
            "operation": row.operation,
            "algorithm": row.algorithm,
            "parameters": json.loads(row.parameters) if row.parameters else {},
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
        delete_output(record.output_path)
        db.delete(record)
        db.commit()
    return {"deleted": experiment_id}


@app.get("/api/dashboard")
def dashboard():
    with Session() as db:
        records = db.query(Experiment).order_by(Experiment.created_at.desc()).all()
    restoration_count = sum(row.operation == "restoration" for row in records)
    svd_count = sum(row.operation in {"svd", "svd-compare"} for row in records)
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
