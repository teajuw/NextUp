"""SQLite cache for track analysis results."""

import hashlib
import json
import sqlite3
from pathlib import Path
from typing import Optional

DB_PATH = Path(__file__).parent / "analysis_cache.db"


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create the cache table if it doesn't exist."""
    conn = _get_conn()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS track_analysis (
            file_hash TEXT PRIMARY KEY,
            filename TEXT NOT NULL,
            analysis_json TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


def hash_file(filepath: str | Path) -> str:
    """Get SHA256 hash of file content."""
    h = hashlib.sha256()
    with open(filepath, "rb") as f:
        # Read in chunks for large files
        for chunk in iter(lambda: f.read(8192), b""):
            h.update(chunk)
    return h.hexdigest()


def get_cached(file_hash: str) -> Optional[dict]:
    """Get cached analysis by file hash."""
    conn = _get_conn()
    row = conn.execute(
        "SELECT analysis_json FROM track_analysis WHERE file_hash = ?",
        (file_hash,)
    ).fetchone()
    conn.close()

    if row:
        return json.loads(row["analysis_json"])
    return None


def store_cached(file_hash: str, filename: str, analysis: dict):
    """Store analysis result in cache."""
    conn = _get_conn()
    conn.execute(
        """INSERT OR REPLACE INTO track_analysis (file_hash, filename, analysis_json)
           VALUES (?, ?, ?)""",
        (file_hash, filename, json.dumps(analysis))
    )
    conn.commit()
    conn.close()


# Initialize DB on import
init_db()
