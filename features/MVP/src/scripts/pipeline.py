#!/usr/bin/env python3
"""
Unified analysis pipeline for DJ tracks.

Usage:
    python pipeline.py /path/to/music           # Scan folder
    python pipeline.py /path/to/music --deep    # Include structure analysis
    python pipeline.py --reanalyze              # Re-analyze existing tracks
"""

import os
os.environ['NUMBA_CACHE_DIR'] = '/tmp/numba_cache'

import argparse
import json
import sys
from pathlib import Path
from datetime import datetime

# Add parent to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))
from db.models import Track, get_session, init_db

# Import analysis functions
from scripts.analyze import analyze_track
from scripts.analyze_structure import analyze_structure


def scan_folder(folder_path: str, extensions: list[str] = None) -> list[Path]:
    """Find all audio files in folder."""
    if extensions is None:
        extensions = [".mp3", ".wav", ".flac", ".m4a", ".aac"]

    folder = Path(folder_path)
    if not folder.exists():
        print(f"Error: Folder not found: {folder_path}")
        return []

    audio_files = []
    for ext in extensions:
        audio_files.extend(folder.rglob(f"*{ext}"))

    return sorted(audio_files)


def process_track(filepath: Path, source_folder: str, deep: bool = False) -> dict | None:
    """Process a single track through the analysis pipeline."""
    try:
        # Basic analysis (BPM, key, energy)
        print(f"  Loading & analyzing...")
        analysis = analyze_track(filepath)

        # Parse artist/title from filename
        name = filepath.stem
        if " - " in name:
            parts = name.split(" - ", 1)
            artist, title = parts[0].strip(), parts[1].strip()
        else:
            artist, title = "Unknown", name

        result = {
            "filepath": str(filepath),
            "filename": filepath.name,
            "title": title,
            "artist": artist,
            "bpm": analysis["bpm"],
            "key": analysis["key"],
            "camelot": analysis["camelot"],
            "energy": analysis["energy"],
            "duration": analysis["duration"],
            "peaks": json.dumps(analysis["peaks"]),
            "source_folder": source_folder,
            "structure": None,
        }

        # Deep analysis (structure) - optional
        if deep and True:
            print(f"  Analyzing structure...")
            segments = analyze_structure(filepath)
            if segments:
                result["structure"] = json.dumps(segments)
                print(f"    → {len(segments)} segments: {[s['label'] for s in segments]}")

        return result

    except Exception as e:
        print(f"  Error: {e}")
        return None


def run_pipeline(
    folder_path: str = None,
    deep: bool = False,
    force: bool = False,
    extensions: list[str] = None,
):
    """Run the full analysis pipeline."""
    init_db()
    session = get_session()

    # Find files to process
    if folder_path:
        audio_files = scan_folder(folder_path, extensions)
        source_folder = folder_path
        print(f"Found {len(audio_files)} audio files in {folder_path}\n")
    else:
        # Re-analyze existing tracks in DB
        tracks = session.query(Track).all()
        audio_files = [Path(t.filepath) for t in tracks if Path(t.filepath).exists()]
        source_folder = None
        print(f"Re-analyzing {len(audio_files)} existing tracks\n")

    if not audio_files:
        print("No audio files to process.")
        return

    # Process each file
    stats = {"processed": 0, "skipped": 0, "errors": 0}

    for i, filepath in enumerate(audio_files, 1):
        print(f"[{i}/{len(audio_files)}] {filepath.name}")

        # Check if already in database
        existing = session.query(Track).filter_by(filepath=str(filepath)).first()

        if existing and not force:
            # If doing deep analysis and structure is missing, analyze structure only
            if deep and True and not existing.structure:
                print(f"  Analyzing structure (track already has basic analysis)...")
                segments = analyze_structure(filepath)
                if segments:
                    existing.structure = json.dumps(segments)
                    session.commit()
                    print(f"    → {len(segments)} segments")
            else:
                print(f"  Already analyzed, skipping.")
                stats["skipped"] += 1
            print()
            continue

        # Process track
        result = process_track(filepath, source_folder or existing.source_folder if existing else "", deep)

        if result:
            if existing and force:
                # Update existing
                for key, value in result.items():
                    setattr(existing, key, value)
                existing.analyzed_at = datetime.utcnow()
            else:
                # Create new
                track = Track(**result)
                session.add(track)

            session.commit()
            stats["processed"] += 1
            print(f"  → {result['bpm']} BPM, {result['camelot']}, energy={result['energy']}")
        else:
            stats["errors"] += 1

        print()

    session.close()

    print("=" * 50)
    print(f"Pipeline complete!")
    print(f"  Processed: {stats['processed']}")
    print(f"  Skipped:   {stats['skipped']}")
    print(f"  Errors:    {stats['errors']}")



def main():
    parser = argparse.ArgumentParser(
        description="DJ Track Analysis Pipeline",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python pipeline.py /path/to/music           # Scan and analyze folder
  python pipeline.py /path/to/music --deep    # Include structure detection
  python pipeline.py --reanalyze              # Re-analyze all DB tracks
  python pipeline.py --reanalyze --deep       # Add structure to existing tracks
        """
    )
    parser.add_argument("folder", nargs="?", help="Folder to scan for audio files")
    parser.add_argument("--deep", "-d", action="store_true", help="Include structure analysis (slower)")
    parser.add_argument("--force", "-f", action="store_true", help="Re-analyze existing tracks")
    parser.add_argument("--reanalyze", "-r", action="store_true", help="Re-analyze tracks already in DB")

    args = parser.parse_args()

    if not args.folder and not args.reanalyze:
        parser.print_help()
        print("\nError: Provide a folder path or use --reanalyze")
        sys.exit(1)

    run_pipeline(
        folder_path=args.folder,
        deep=args.deep,
        force=args.force or args.reanalyze,
    )


if __name__ == "__main__":
    main()
