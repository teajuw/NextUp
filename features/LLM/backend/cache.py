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
    """Create the cache tables if they don't exist."""
    conn = _get_conn()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS track_analysis (
            file_hash TEXT PRIMARY KEY,
            filename TEXT NOT NULL,
            analysis_json TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    # Track metadata from Spotify (cover art, etc.) and user overrides
    conn.execute("""
        CREATE TABLE IF NOT EXISTS track_metadata (
            filepath TEXT PRIMARY KEY,
            spotify_id TEXT,
            cover_url TEXT,
            colors_json TEXT,
            youtube_url TEXT,
            user_title TEXT,
            user_artist TEXT,
            user_bpm REAL,
            user_key TEXT,
            user_genre TEXT,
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


def clear_cache(file_hash: str):
    """Remove a cached analysis by file hash."""
    conn = _get_conn()
    conn.execute("DELETE FROM track_analysis WHERE file_hash = ?", (file_hash,))
    conn.commit()
    conn.close()


def get_all_cached_hashes() -> set[str]:
    """Get all file hashes that have been analyzed."""
    conn = _get_conn()
    rows = conn.execute("SELECT file_hash FROM track_analysis").fetchall()
    conn.close()
    return {row["file_hash"] for row in rows}


def get_cached_by_hash(file_hash: str) -> Optional[dict]:
    """Get cached analysis by file hash (returns summary info)."""
    conn = _get_conn()
    row = conn.execute(
        "SELECT analysis_json FROM track_analysis WHERE file_hash = ?",
        (file_hash,)
    ).fetchone()
    conn.close()

    if row:
        data = json.loads(row["analysis_json"])
        # Return summary for library display
        # Use allin1 BPM - essentia often doubles the tempo on slower tracks
        bpm_data = data.get("bpm", {})
        bpm = bpm_data.get("allin1") or bpm_data.get("essentia")
        return {
            "bpm": bpm,
            "key": data.get("camelot"),
            "genres": [g["label"] for g in data.get("genres", [])[:3]],
        }
    return None


def store_track_metadata(
    filepath: str,
    spotify_id: str | None,
    cover_url: str | None,
    colors: dict | None = None,
    youtube_url: str | None = None
):
    """Store track metadata from Spotify."""
    conn = _get_conn()
    colors_json = json.dumps(colors) if colors else None
    conn.execute(
        """INSERT OR REPLACE INTO track_metadata (filepath, spotify_id, cover_url, colors_json, youtube_url)
           VALUES (?, ?, ?, ?, ?)""",
        (filepath, spotify_id, cover_url, colors_json, youtube_url)
    )
    conn.commit()
    conn.close()


def get_track_metadata(filepath: str) -> Optional[dict]:
    """Get track metadata by filepath."""
    conn = _get_conn()
    row = conn.execute(
        """SELECT spotify_id, cover_url, colors_json, youtube_url,
                  user_title, user_artist, user_bpm, user_key, user_genre,
                  created_at FROM track_metadata WHERE filepath = ?""",
        (filepath,)
    ).fetchone()
    conn.close()

    if row:
        colors = json.loads(row["colors_json"]) if row["colors_json"] else None
        return {
            "spotify_id": row["spotify_id"],
            "cover_url": row["cover_url"],
            "colors": colors,
            "youtube_url": row["youtube_url"],
            "user_title": row["user_title"],
            "user_artist": row["user_artist"],
            "user_bpm": row["user_bpm"],
            "user_key": row["user_key"],
            "user_genre": row["user_genre"],
            "added_at": row["created_at"],
        }
    return None


def update_track_youtube_url(filepath: str, youtube_url: str | None):
    """Update just the youtube_url for a track."""
    conn = _get_conn()
    conn.execute(
        "UPDATE track_metadata SET youtube_url = ? WHERE filepath = ?",
        (youtube_url, filepath)
    )
    conn.commit()
    conn.close()


def update_track_user_overrides(
    filepath: str,
    title: str | None = None,
    artist: str | None = None,
    bpm: float | None = None,
    key: str | None = None,
    genre: str | None = None,
    source_url: str | None = None
):
    """Update user override fields for a track."""
    conn = _get_conn()
    # First ensure the record exists
    existing = conn.execute(
        "SELECT filepath FROM track_metadata WHERE filepath = ?",
        (filepath,)
    ).fetchone()

    if existing:
        # Update existing record
        conn.execute(
            """UPDATE track_metadata SET
               user_title = COALESCE(?, user_title),
               user_artist = COALESCE(?, user_artist),
               user_bpm = COALESCE(?, user_bpm),
               user_key = COALESCE(?, user_key),
               user_genre = COALESCE(?, user_genre),
               youtube_url = COALESCE(?, youtube_url)
               WHERE filepath = ?""",
            (title, artist, bpm, key, genre, source_url, filepath)
        )
    else:
        # Create new record with user overrides
        conn.execute(
            """INSERT INTO track_metadata
               (filepath, user_title, user_artist, user_bpm, user_key, user_genre, youtube_url)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (filepath, title, artist, bpm, key, genre, source_url)
        )

    conn.commit()
    conn.close()


def _migrate_db():
    """Run database migrations for schema changes."""
    conn = _get_conn()
    # Check which columns exist
    cursor = conn.execute("PRAGMA table_info(track_metadata)")
    columns = [row[1] for row in cursor.fetchall()]
    if "colors_json" not in columns:
        conn.execute("ALTER TABLE track_metadata ADD COLUMN colors_json TEXT")
    if "youtube_url" not in columns:
        conn.execute("ALTER TABLE track_metadata ADD COLUMN youtube_url TEXT")
    if "user_title" not in columns:
        conn.execute("ALTER TABLE track_metadata ADD COLUMN user_title TEXT")
    if "user_artist" not in columns:
        conn.execute("ALTER TABLE track_metadata ADD COLUMN user_artist TEXT")
    if "user_bpm" not in columns:
        conn.execute("ALTER TABLE track_metadata ADD COLUMN user_bpm REAL")
    if "user_key" not in columns:
        conn.execute("ALTER TABLE track_metadata ADD COLUMN user_key TEXT")
    if "user_genre" not in columns:
        conn.execute("ALTER TABLE track_metadata ADD COLUMN user_genre TEXT")
    conn.commit()
    conn.close()


# Initialize and migrate DB on import
init_db()
_migrate_db()
