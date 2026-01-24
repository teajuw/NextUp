"""
download.py - Audio download via yt-dlp (direct, no spotDL)

Downloads from YouTube and converts to MP3.
No Spotify API calls - we get metadata from spotify.py.
"""

import os
import re
import subprocess
from pathlib import Path
from typing import Optional, Tuple

from dotenv import load_dotenv
load_dotenv()

# Music library location
MUSIC_DIR = Path.home() / "Music" / "REMI"
MUSIC_DIR.mkdir(parents=True, exist_ok=True)


def sanitize_filename(s: str) -> str:
    """Remove filesystem-unsafe characters."""
    return re.sub(r'[<>:"/\\|?*]', '', s).strip()


def download_from_youtube(
    youtube_url: str,
    artist: str,
    title: str,
    cover_url: Optional[str] = None,
) -> Optional[Path]:
    """
    Download audio from YouTube and save as MP3.

    Args:
        youtube_url: YouTube video URL
        artist: Artist name (for folder and metadata)
        title: Track title (for filename and metadata)
        cover_url: Album art URL (embedded in MP3)

    Returns:
        Path to downloaded MP3, or None if failed
    """
    # Create artist directory
    artist_dir = MUSIC_DIR / sanitize_filename(artist)
    artist_dir.mkdir(parents=True, exist_ok=True)

    # Output path
    output_path = artist_dir / f"{sanitize_filename(title)}.mp3"

    # Build yt-dlp command
    cmd = [
        "yt-dlp",
        "--extract-audio",
        "--audio-format", "mp3",
        "--audio-quality", "0",  # Best quality
        "--output", str(output_path.with_suffix(".%(ext)s")),
        "--no-playlist",
        "--quiet",
        "--no-warnings",
    ]

    # Add metadata
    cmd.extend([
        "--add-metadata",
        "--parse-metadata", f"title:{title}",
        "--parse-metadata", f"artist:{artist}",
    ])

    # Add cover art if available
    if cover_url:
        cmd.extend(["--embed-thumbnail"])

    cmd.append(youtube_url)

    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=300,  # 5 minute timeout
        )

        if result.returncode == 0 and output_path.exists():
            return output_path

        # Check for common output patterns
        if output_path.with_suffix(".mp3").exists():
            return output_path.with_suffix(".mp3")

        # yt-dlp might add extra info to filename
        for f in artist_dir.glob(f"{sanitize_filename(title)}*.mp3"):
            return f

        print(f"yt-dlp error: {result.stderr}")
        return None

    except subprocess.TimeoutExpired:
        print("Download timed out")
        return None
    except Exception as e:
        print(f"Download error: {e}")
        return None


def find_existing(artist: str, title: str) -> Optional[Path]:
    """
    Check if a track is already downloaded.

    Returns filepath if found, None otherwise.
    """
    artist_dir = MUSIC_DIR / sanitize_filename(artist)
    if not artist_dir.exists():
        return None

    expected = artist_dir / f"{sanitize_filename(title)}.mp3"
    if expected.exists():
        return expected

    # Fuzzy match
    for f in artist_dir.glob("*.mp3"):
        if sanitize_filename(title).lower() in f.stem.lower():
            return f

    return None
