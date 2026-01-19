#!/usr/bin/env python3
"""Download songs from YouTube using yt-dlp."""

import argparse
import json
import subprocess
import sys
from pathlib import Path

SONGS_DIR = Path(__file__).parent.parent.parent / "songs"


def download_song(url: str, output_dir: Path = SONGS_DIR) -> bool:
    """Download a single song as MP3."""
    output_dir.mkdir(parents=True, exist_ok=True)

    cmd = [
        "yt-dlp",
        "-x",                          # Extract audio
        "--audio-format", "mp3",       # Convert to MP3
        "--audio-quality", "0",        # Best quality
        "-o", str(output_dir / "%(title)s.%(ext)s"),
        "--no-playlist",               # Single video only
        url,
    ]

    result = subprocess.run(cmd)
    return result.returncode == 0


def download_playlist(url: str, output_dir: Path = SONGS_DIR, limit: int = 25) -> int:
    """Download songs from a playlist. Returns count of successful downloads."""
    output_dir.mkdir(parents=True, exist_ok=True)

    cmd = [
        "yt-dlp",
        "-x",
        "--audio-format", "mp3",
        "--audio-quality", "0",
        "-o", str(output_dir / "%(title)s.%(ext)s"),
        "--yes-playlist",
        "--playlist-end", str(limit),  # Limit to N songs
        url,
    ]

    result = subprocess.run(cmd)
    return result.returncode


def download_from_file(filepath: str, output_dir: Path = SONGS_DIR) -> int:
    """Download songs from a text file (one URL per line)."""
    output_dir.mkdir(parents=True, exist_ok=True)

    urls = Path(filepath).read_text().strip().split("\n")
    urls = [u.strip() for u in urls if u.strip() and not u.startswith("#")]

    success = 0
    for i, url in enumerate(urls, 1):
        print(f"\n[{i}/{len(urls)}] Downloading: {url}")
        if download_song(url, output_dir):
            success += 1

    print(f"\nCompleted: {success}/{len(urls)} songs downloaded")
    return success


def download_from_json(filepath: str, output_dir: Path = SONGS_DIR) -> int:
    """Download songs from JSON file using YouTube search."""
    output_dir.mkdir(parents=True, exist_ok=True)

    songs = json.loads(Path(filepath).read_text())

    success = 0
    for i, song in enumerate(songs, 1):
        query = f"{song['artist']} - {song['title']}"
        print(f"\n[{i}/{len(songs)}] Searching: {query}")

        cmd = [
            "yt-dlp",
            "-x",
            "--audio-format", "mp3",
            "--audio-quality", "0",
            "-o", str(output_dir / "%(title)s.%(ext)s"),
            f"ytsearch1:{query}",  # Search YouTube, take first result
        ]

        result = subprocess.run(cmd)
        if result.returncode == 0:
            success += 1

    print(f"\nCompleted: {success}/{len(songs)} songs downloaded")
    return success


def main():
    parser = argparse.ArgumentParser(description="Download songs for DJ analysis")
    parser.add_argument("source", help="URL (video or playlist) or path to .txt file with URLs")
    parser.add_argument("-o", "--output", type=Path, default=SONGS_DIR, help="Output directory")
    parser.add_argument("-n", "--limit", type=int, default=25, help="Max songs from playlist")
    parser.add_argument("--playlist", action="store_true", help="Treat URL as playlist")

    args = parser.parse_args()

    if args.source.endswith(".json"):
        download_from_json(args.source, args.output)
    elif args.source.endswith(".txt"):
        download_from_file(args.source, args.output)
    elif args.playlist:
        download_playlist(args.source, args.output, args.limit)
    else:
        download_song(args.source, args.output)


if __name__ == "__main__":
    main()
