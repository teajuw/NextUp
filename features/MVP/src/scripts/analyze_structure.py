#!/usr/bin/env python3
"""Analyze song structure using librosa segmentation."""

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


def load_audio(filepath: Path):
    """Load audio using pydub (more reliable for MP3s)."""
    audio = AudioSegment.from_file(filepath)
    audio = audio.set_channels(1)
    sr = audio.frame_rate
    samples = np.array(audio.get_array_of_samples(), dtype=np.float32)
    samples = samples / (2**15)
    return samples, sr


def analyze_structure(filepath: Path) -> list[dict]:
    """Analyze song structure using librosa segmentation."""
    try:
        print("    Loading audio...")
        y, sr = load_audio(filepath)
        duration = len(y) / sr

        print("    Computing features...")
        # Compute mel spectrogram for segmentation
        S = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=128)
        S_db = librosa.power_to_db(S, ref=np.max)

        # Compute MFCCs for structure analysis
        mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)

        print("    Detecting segments...")
        # Use librosa's structural segmentation
        # This finds boundaries based on spectral changes
        # k = number of segments (estimate based on duration)
        num_segments = max(4, min(12, int(duration / 30)))  # ~30 sec per segment
        bounds = librosa.segment.agglomerative(mfcc, k=num_segments)
        bound_times = librosa.frames_to_time(bounds, sr=sr)

        # Compute RMS energy for each segment to help label them
        rms = librosa.feature.rms(y=y)[0]
        rms_times = librosa.frames_to_time(np.arange(len(rms)), sr=sr)

        # Build segments
        segments = []
        bound_times = [0.0] + list(bound_times) + [duration]

        # Remove duplicate/close boundaries
        filtered_bounds = [bound_times[0]]
        for t in bound_times[1:]:
            if t - filtered_bounds[-1] > 5.0:  # Minimum 5 second segments
                filtered_bounds.append(t)
        if filtered_bounds[-1] < duration - 2:
            filtered_bounds.append(duration)

        for i in range(len(filtered_bounds) - 1):
            start = filtered_bounds[i]
            end = filtered_bounds[i + 1]

            # Get average energy for this segment
            mask = (rms_times >= start) & (rms_times < end)
            if mask.any():
                seg_energy = np.mean(rms[mask])
            else:
                seg_energy = 0

            segments.append({
                "start": round(start, 2),
                "end": round(end, 2),
                "energy": float(seg_energy),
            })

        # Label segments based on position and energy
        if len(segments) > 0:
            energies = [s["energy"] for s in segments]
            max_energy = max(energies) if energies else 1
            avg_energy = np.mean(energies) if energies else 0

            for i, seg in enumerate(segments):
                # Normalize energy
                norm_energy = seg["energy"] / max_energy if max_energy > 0 else 0

                # Label based on position and energy
                if i == 0 and seg["end"] - seg["start"] < 30:
                    label = "intro"
                elif i == len(segments) - 1 and seg["end"] - seg["start"] < 30:
                    label = "outro"
                elif norm_energy > 0.8:
                    label = "chorus"
                elif norm_energy > 0.5:
                    label = "verse"
                else:
                    label = "bridge"

                seg["label"] = label
                del seg["energy"]  # Remove energy from final output

        return segments

    except Exception as e:
        print(f"    Error: {e}")
        import traceback
        traceback.print_exc()
        return []


def analyze_all_structures(force: bool = False):
    """Analyze structure for all tracks in database."""
    init_db()
    session = get_session()

    # Get tracks without structure (or all if force)
    if force:
        tracks = session.query(Track).all()
    else:
        tracks = session.query(Track).filter(
            (Track.structure == None) | (Track.structure == "") | (Track.structure == "null")
        ).all()

    print(f"Found {len(tracks)} tracks to analyze\n")

    for i, track in enumerate(tracks, 1):
        print(f"[{i}/{len(tracks)}] {track.filename}")

        filepath = Path(track.filepath)
        if not filepath.exists():
            print(f"    File not found, skipping\n")
            continue

        segments = analyze_structure(filepath)

        if segments:
            track.structure = json.dumps(segments)
            session.commit()
            labels = [s["label"] for s in segments]
            print(f"    Found {len(segments)} segments: {labels}\n")
        else:
            print(f"    No structure detected\n")

    session.close()
    print("Done!")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Analyze song structure")
    parser.add_argument("--force", "-f", action="store_true", help="Re-analyze all tracks")
    args = parser.parse_args()

    analyze_all_structures(force=args.force)
