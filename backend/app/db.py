"""Postgres access.

Run `python -m app.db` to create the tables, or `python -m app.db .env.production` to create them in
the database named in that file.
"""

import sys
import time
from pathlib import Path
from uuid import UUID

import psycopg
from pydantic import BaseModel

from app.schemas import Level

SCHEMA = Path(__file__).parent.parent / "schema.sql"


class Card(BaseModel):
    """Everything a shared roast reveals."""

    id: UUID
    level: Level
    score: int
    headline: str


def save_roast(db: psycopg.Connection, level: Level, score: int, headline: str) -> UUID:
    row = db.execute(
        "insert into roasts (level, score, headline) values (%s, %s, %s) returning id",
        [level, score, headline],
    ).fetchone()
    return row[0]


def publish(db: psycopg.Connection, roast_id: UUID) -> bool:
    return db.execute("update roasts set is_public = true where id = %s", [roast_id]).rowcount == 1


def public_card(db: psycopg.Connection, roast_id: UUID) -> Card | None:
    row = db.execute(
        "select level, score, headline from roasts where id = %s and is_public", [roast_id]
    ).fetchone()
    return Card(id=roast_id, level=row[0], score=row[1], headline=row[2]) if row else None


def migrate(database_url: str, wait_seconds: int = 0) -> None:
    deadline = time.monotonic() + wait_seconds
    while True:
        try:
            with psycopg.connect(database_url, connect_timeout=5) as db:
                db.execute(SCHEMA.read_text(encoding="utf-8"))
            return
        except psycopg.OperationalError:
            if time.monotonic() > deadline:
                raise
            time.sleep(1)


if __name__ == "__main__":
    from app.config import Settings

    env_file = sys.argv[1] if len(sys.argv) > 1 else ".env"
    if not Path(env_file).exists():
        sys.exit(f"There is no {env_file} in this folder")
    url = Settings(_env_file=env_file).database_url
    if not url:
        sys.exit(f"DATABASE_URL is missing from {env_file}")
    migrate(url, wait_seconds=60)
    print("Database ready")
