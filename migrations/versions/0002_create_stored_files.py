"""Create stored_files table

Revision ID: 0002_stored_files
Revises: 0001_experiments
Create Date: 2026-12-27
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_stored_files"
down_revision = "0001_experiments"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if sa.inspect(bind).has_table("stored_files"):
        return
    op.create_table(
        "stored_files",
        sa.Column("key", sa.String(length=255), primary_key=True),
        sa.Column("data", sa.LargeBinary(), nullable=False),
        sa.Column("size", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.Float(), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("stored_files")
