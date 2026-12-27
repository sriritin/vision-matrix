"""Create experiments table

Revision ID: 0001_experiments
Revises:
Create Date: 2026-12-27
"""
from alembic import op
import sqlalchemy as sa

revision = "0001_experiments"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if sa.inspect(bind).has_table("experiments"):
        return
    op.create_table(
        "experiments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("experiment_id", sa.String(length=64), nullable=True),
        sa.Column("operation", sa.String(length=64), nullable=True),
        sa.Column("algorithm", sa.String(length=64), nullable=True),
        sa.Column("parameters", sa.Text(), nullable=True),
        sa.Column("processing_time", sa.Float(), nullable=True),
        sa.Column("psnr", sa.Float(), nullable=True),
        sa.Column("ssim", sa.Float(), nullable=True),
        sa.Column("source_path", sa.Text(), nullable=True),
        sa.Column("output_path", sa.Text(), nullable=True),
        sa.Column("created_at", sa.Float(), nullable=True),
        sa.UniqueConstraint("experiment_id"),
    )
    op.create_index("ix_experiments_experiment_id", "experiments", ["experiment_id"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_experiments_experiment_id", table_name="experiments")
    op.drop_table("experiments")
