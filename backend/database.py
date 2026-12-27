import os
from pathlib import Path

from sqlalchemy import Column, Float, Integer, LargeBinary, String, Text, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

ROOT = Path(__file__).resolve().parent.parent


def normalize_database_url(url: str) -> str:
    """Convert provider URLs (Render/Heroku style) to a SQLAlchemy psycopg URL."""
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://") and "+psycopg" not in url:
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    return url


database_url = normalize_database_url(
    os.getenv("DATABASE_URL", f"sqlite:///{ROOT / 'visionmatrix.db'}")
)

if database_url.startswith("sqlite"):
    engine = create_engine(database_url, connect_args={"check_same_thread": False})
else:
    engine = create_engine(
        database_url,
        pool_pre_ping=True,
        pool_recycle=300,
        pool_size=5,
        max_overflow=5,
    )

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


class StoredFile(Base):
    """Result images kept in the database when no bucket or persistent disk is configured."""

    __tablename__ = "stored_files"
    key = Column(String(255), primary_key=True)
    data = Column(LargeBinary, nullable=False)
    size = Column(Integer)
    created_at = Column(Float)


Session = sessionmaker(bind=engine)
