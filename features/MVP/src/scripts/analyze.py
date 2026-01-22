#!/usr/bin/env python3
"""Analyze audio files using librosa."""

import os
os.environ['NUMBA_CACHE_DIR'] = '/tmp/numba_cache'

import argparse
import json
import sys
from pathlib import Path

import librosa
import numpy as np
from pydub import AudioSegment

# Add parent to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))
from db.models import Track, get_session, init_db


# Camelot wheel mapping: (key, mode) -> camelot code
# mode: 0 = minor, 1 = major
CAMELOT_MAP = {
    ("C", 1): "8B",  ("A", 0): "8A",
    ("G", 1): "9B",  ("E", 0): "9A",
    ("D", 1): "10B", ("B", 0): "10A",
    ("A", 1): "11B", ("F#", 0): "11A",
    ("E", 1): "12B", ("C#", 0): "12A",
    ("B", 1): "1B",  ("G#", 0): "1A",
    ("F#", 1): "2B", ("D#", 0): "2A",
    ("C#", 1): "3B", ("A#", 0): "3A",
    ("G#", 1): "4B", ("F", 0): "4A",
    ("D#", 1): "5B", ("C", 0): "5A",
    ("A#", 1): "6B", ("G", 0): "6A",
    ("F", 1): "7B",  ("D", 0): "7A",
    # Enharmonic equivalents
    ("Db", 1): "3B", ("Bb", 0): "3A",
    ("Ab", 1): "4B", ("Eb", 0): "5A",
    ("Eb", 1): "5B", ("Gb", 0): "2A",
    ("Bb", 1): "6B", ("Gb", 1): "2B",
}

KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def detect_key(y, sr):
    """Detect musical key using chroma features."""
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
    chroma_avg = np.mean(chroma, axis=1)

    # Simple key detection: find dominant pitch class
    key_idx = np.argmax(chroma_avg)
    key_name = KEY_NAMES[key_idx]

    # Estimate major/minor using chroma correlation
    # (simplified - assumes major for now, could improve with Krumhansl-Schmuckler)
    mode = 1  # major

    return key_name, mode


def to_camelot(key_name, mode):
    """Convert key to Camelot notation."""
    return CAMELOT_MAP.get((key_name, mode), "?")


def load_audio_pydub(filepath: Path):
    """Load audio using pydub (more reliable than librosa for MP3s)."""
    audio = AudioSegment.from_mp3(filepath)
    # Convert to mono and get raw samples
    audio = audio.set_channels(1)
    sr = audio.frame_rate
    # Convert to numpy array, normalize to [-1, 1]
    samples = np.array(audio.get_array_of_samples(), dtype=np.float32)
    samples = samples / (2**15)  # 16-bit audio normalization
    return samples, sr


def compute_peaks(y: np.ndarray, num_peaks: int = 500) -> list[float]:
    """Compute waveform peaks for visualization."""
    # Take absolute value for amplitude
    y_abs = np.abs(y)

    # Divide into chunks
    chunk_size = len(y_abs) // num_peaks
    if chunk_size == 0:
        chunk_size = 1

    peaks = []
    for i in range(num_peaks):
        start = i * chunk_size
        end = min(start + chunk_size, len(y_abs))
        if start < len(y_abs):
            peak = float(np.max(y_abs[start:end]))
            peaks.append(round(peak, 4))
        else:
            peaks.append(0.0)

    # Normalize to 0-1
    max_peak = max(peaks) if peaks else 1
    if max_peak > 0:
        peaks = [round(p / max_peak, 4) for p in peaks]

    return peaks


def analyze_track(filepath: Path) -> dict:
    """Analyze a single audio file."""
    print(f"  Loading audio...")
    y, sr = load_audio_pydub(filepath)
    duration = len(y) / sr

    print(f"  Detecting BPM...")
    tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
    bpm = float(tempo) if np.isscalar(tempo) else float(tempo[0])

    print(f"  Detecting key...")
    key_name, mode = detect_key(y, sr)
    camelot = to_camelot(key_name, mode)
    key_str = f"{key_name} {'major' if mode else 'minor'}"

    print(f"  Computing energy...")
    rms = librosa.feature.rms(y=y)[0]
    energy = float(np.mean(rms))
    # Normalize energy to 0-1 range (approximate)
    energy = min(1.0, energy * 10)

    print(f"  Computing waveform peaks...")
    peaks = compute_peaks(y)

    return {
        "duration": duration,
        "bpm": round(bpm, 1),
        "key": key_str,
        "camelot": camelot,
        "energy": round(energy, 3),
        "peaks": peaks,
    }


def analyze_all(songs_dir: Path, force: bool = False):
    """Analyze all MP3 files in directory and save to database."""
    init_db()
    session = get_session()

    mp3_files = list(songs_dir.glob("*.mp3"))
    print(f"Found {len(mp3_files)} MP3 files\n")

    for i, filepath in enumerate(mp3_files, 1):
        print(f"[{i}/{len(mp3_files)}] Analyzing: {filepath.name}")

        # Skip if already in database (unless --force)
        existing = session.query(Track).filter_by(filepath=str(filepath)).first()
        if existing and not force:
            print(f"  Already analyzed, skipping.\n")
            continue
        elif existing and force:
            session.delete(existing)
            session.commit()

        try:
            analysis = analyze_track(filepath)

            # Parse artist - title from filename
            name = filepath.stem
            if " - " in name:
                parts = name.split(" - ", 1)
                artist, title = parts[0].strip(), parts[1].strip()
            else:
                artist, title = "Unknown", name

            track = Track(
                filepath=str(filepath),
                filename=filepath.name,
                title=title,
                artist=artist,
                bpm=analysis["bpm"],
                key=analysis["key"],
                camelot=analysis["camelot"],
                energy=analysis["energy"],
                duration=analysis["duration"],
                peaks=json.dumps(analysis["peaks"]),
            )

            session.add(track)
            session.commit()

            print(f"  → {analysis['bpm']} BPM, {analysis['camelot']}, energy={analysis['energy']}\n")

        except Exception as e:
            import traceback
            print(f"  Error: {e}")
            traceback.print_exc()
            print()
            continue

    print(f"Done! Analyzed {len(mp3_files)} tracks.")
    session.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Analyze audio files")
    parser.add_argument("--force", "-f", action="store_true", help="Re-analyze existing tracks")
    args = parser.parse_args()

    songs_dir = Path(__file__).parent.parent.parent / "songs"

    if not songs_dir.exists():
        print(f"Songs directory not found: {songs_dir}")
        sys.exit(1)

    analyze_all(songs_dir, force=args.force)
