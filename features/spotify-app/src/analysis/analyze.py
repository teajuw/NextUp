"""
Audio analysis using multiple specialized libraries:
- madmom: BPM detection (neural network, fewer octave errors)
- essentia: Key detection (Krumhansl-Schmuckler algorithm)
- allin1: Structure detection (deep learning for intro/verse/chorus/outro)
- librosa: Energy, peaks, fallback for other features
"""

import os
os.environ['NUMBA_CACHE_DIR'] = '/tmp/numba_cache'

import json
from pathlib import Path
from typing import Optional

import numpy as np
from pydub import AudioSegment

# Always available
import librosa

# Optional imports with fallbacks
try:
    import madmom
    MADMOM_AVAILABLE = True
except ImportError:
    MADMOM_AVAILABLE = False
    print("madmom not available, falling back to librosa for BPM")

try:
    import essentia.standard as es
    ESSENTIA_AVAILABLE = True
except ImportError:
    ESSENTIA_AVAILABLE = False
    print("essentia not available, falling back to librosa for key")

try:
    import allin1
    ALLIN1_AVAILABLE = True
except ImportError:
    ALLIN1_AVAILABLE = False
    print("allin1 not available, falling back to librosa for structure")


# Camelot wheel mapping: (key, mode) -> camelot code
# mode: 'minor' or 'major'
CAMELOT_MAP = {
    ("C", "major"): "8B",  ("A", "minor"): "8A",
    ("G", "major"): "9B",  ("E", "minor"): "9A",
    ("D", "major"): "10B", ("B", "minor"): "10A",
    ("A", "major"): "11B", ("F#", "minor"): "11A",
    ("E", "major"): "12B", ("C#", "minor"): "12A",
    ("B", "major"): "1B",  ("G#", "minor"): "1A",
    ("F#", "major"): "2B", ("D#", "minor"): "2A",
    ("C#", "major"): "3B", ("A#", "minor"): "3A",
    ("G#", "major"): "4B", ("F", "minor"): "4A",
    ("D#", "major"): "5B", ("C", "minor"): "5A",
    ("A#", "major"): "6B", ("G", "minor"): "6A",
    ("F", "major"): "7B",  ("D", "minor"): "7A",
    # Enharmonic equivalents
    ("Db", "major"): "3B", ("Bb", "minor"): "3A",
    ("Ab", "major"): "4B", ("Eb", "minor"): "5A",
    ("Eb", "major"): "5B", ("Gb", "minor"): "2A",
    ("Bb", "major"): "6B", ("Gb", "major"): "2B",
}

KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']


def load_audio(filepath: Path):
    """Load audio using pydub (handles MP3s well)."""
    audio = AudioSegment.from_file(filepath)
    audio = audio.set_channels(1)
    sr = audio.frame_rate
    samples = np.array(audio.get_array_of_samples(), dtype=np.float32)
    samples = samples / (2**15)  # 16-bit audio normalization
    return samples, sr


# ============== BPM Detection ==============

def detect_bpm_madmom(filepath: Path) -> float:
    """Detect BPM using madmom's neural network beat tracker."""
    # Use RNNBeatProcessor + DBNBeatTrackingProcessor for best results
    proc = madmom.features.RNNBeatProcessor()
    act = proc(str(filepath))

    beat_proc = madmom.features.DBNBeatTrackingProcessor(fps=100)
    beats = beat_proc(act)

    if len(beats) < 2:
        return 120.0  # Default if not enough beats

    # Calculate BPM from beat intervals
    intervals = np.diff(beats)
    median_interval = np.median(intervals)
    bpm = 60.0 / median_interval

    return float(bpm)


def detect_bpm_librosa(y: np.ndarray, sr: int) -> float:
    """Fallback BPM detection using librosa."""
    tempo, _ = librosa.beat.beat_track(y=y, sr=sr)
    bpm = float(tempo) if np.isscalar(tempo) else float(tempo[0])

    # Normalize to 70-180 range
    while bpm > 180:
        bpm /= 2
    while bpm < 70:
        bpm *= 2

    return bpm


# ============== Key Detection ==============

def detect_key_essentia(filepath: Path) -> tuple[str, str]:
    """Detect key using essentia's KeyExtractor (Krumhansl-Schmuckler)."""
    audio = es.MonoLoader(filename=str(filepath))()

    # Use KeyExtractor with HPCP
    key_extractor = es.KeyExtractor()
    key, scale, strength = key_extractor(audio)

    # essentia returns lowercase scale
    mode = "major" if scale == "major" else "minor"

    return key, mode


def detect_key_librosa(y: np.ndarray, sr: int) -> tuple[str, str]:
    """Fallback key detection using librosa chroma."""
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr)
    chroma_avg = np.mean(chroma, axis=1)

    key_idx = np.argmax(chroma_avg)
    key_name = KEY_NAMES[key_idx]

    # Simple major/minor detection using chroma correlation
    # Compare with major and minor profiles
    major_profile = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
    minor_profile = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

    # Roll profiles to match detected key
    major_corr = np.corrcoef(chroma_avg, np.roll(major_profile, key_idx))[0, 1]
    minor_corr = np.corrcoef(chroma_avg, np.roll(minor_profile, key_idx))[0, 1]

    mode = "major" if major_corr > minor_corr else "minor"

    return key_name, mode


def to_camelot(key_name: str, mode: str) -> str:
    """Convert key to Camelot notation."""
    return CAMELOT_MAP.get((key_name, mode), "?")


# ============== Structure Detection ==============

def detect_structure_allin1(filepath: Path, duration: float) -> list[dict]:
    """Detect structure using allin1's deep learning model."""
    result = allin1.analyze(str(filepath))

    segments = []
    for segment in result.segments:
        segments.append({
            "start": round(segment.start, 2),
            "end": round(segment.end, 2),
            "label": segment.label.lower(),  # intro, verse, chorus, bridge, outro
        })

    return segments


def detect_structure_librosa(y: np.ndarray, sr: int, duration: float) -> list[dict]:
    """Fallback structure detection using librosa segmentation."""
    # Compute MFCCs for structure analysis
    mfcc = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=13)

    # Use librosa's structural segmentation
    num_segments = max(4, min(12, int(duration / 30)))
    bounds = librosa.segment.agglomerative(mfcc, k=num_segments)
    bound_times = librosa.frames_to_time(bounds, sr=sr)

    # Compute RMS energy for labeling
    rms = librosa.feature.rms(y=y)[0]
    rms_times = librosa.frames_to_time(np.arange(len(rms)), sr=sr)

    # Build segments
    bound_times = [0.0] + list(bound_times) + [duration]

    # Remove close boundaries
    filtered_bounds = [bound_times[0]]
    for t in bound_times[1:]:
        if t - filtered_bounds[-1] > 5.0:
            filtered_bounds.append(t)
    if filtered_bounds[-1] < duration - 2:
        filtered_bounds.append(duration)

    segments = []
    for i in range(len(filtered_bounds) - 1):
        start = filtered_bounds[i]
        end = filtered_bounds[i + 1]

        # Get average energy for this segment
        mask = (rms_times >= start) & (rms_times < end)
        seg_energy = np.mean(rms[mask]) if mask.any() else 0

        segments.append({
            "start": round(start, 2),
            "end": round(end, 2),
            "energy": float(seg_energy),
        })

    # Label segments based on position and energy
    if segments:
        energies = [s["energy"] for s in segments]
        max_energy = max(energies) if energies else 1

        for i, seg in enumerate(segments):
            norm_energy = seg["energy"] / max_energy if max_energy > 0 else 0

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
            del seg["energy"]

    return segments


# ============== Energy & Peaks (librosa) ==============

def compute_energy(y: np.ndarray) -> float:
    """Compute energy using RMS with dB normalization."""
    rms = librosa.feature.rms(y=y)[0]
    rms_db = librosa.amplitude_to_db(rms, ref=np.max)
    energy_db = float(np.median(rms_db))
    energy = max(0.0, min(1.0, (energy_db + 40) / 40))
    return energy


def compute_peaks(y: np.ndarray, num_peaks: int = 500) -> list[float]:
    """Compute waveform peaks for visualization."""
    y_abs = np.abs(y)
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


# ============== Main Analysis Function ==============

def analyze_track(filepath: Path, progress_callback=None) -> dict:
    """
    Full analysis of a single audio file using best available libraries.

    Uses:
    - madmom for BPM (falls back to librosa)
    - essentia for key (falls back to librosa)
    - allin1 for structure (falls back to librosa)
    - librosa for energy and peaks
    """
    def update(step: str):
        if progress_callback:
            progress_callback(step)

    update("Loading audio")
    y, sr = load_audio(filepath)
    duration = len(y) / sr

    # BPM Detection
    update("Detecting BPM")
    bpm_source = "librosa"
    if MADMOM_AVAILABLE:
        try:
            bpm = detect_bpm_madmom(filepath)
            bpm_source = "madmom"
            update("BPM detected (madmom)")
        except Exception as e:
            print(f"madmom BPM failed: {e}, falling back to librosa")
            bpm = detect_bpm_librosa(y, sr)
    else:
        bpm = detect_bpm_librosa(y, sr)

    # Key Detection
    update("Detecting key")
    key_source = "librosa"
    if ESSENTIA_AVAILABLE:
        try:
            key_name, mode = detect_key_essentia(filepath)
            key_source = "essentia"
            update("Key detected (essentia)")
        except Exception as e:
            print(f"essentia key failed: {e}, falling back to librosa")
            key_name, mode = detect_key_librosa(y, sr)
    else:
        key_name, mode = detect_key_librosa(y, sr)

    camelot = to_camelot(key_name, mode)
    key_str = f"{key_name} {mode}"

    # Energy
    update("Computing energy")
    energy = compute_energy(y)

    # Peaks
    update("Computing waveform")
    peaks = compute_peaks(y)

    # Structure Detection
    update("Analyzing structure")
    structure_source = "librosa"
    if ALLIN1_AVAILABLE:
        try:
            structure = detect_structure_allin1(filepath, duration)
            structure_source = "allin1"
            update("Structure detected (allin1)")
        except Exception as e:
            print(f"allin1 structure failed: {e}, falling back to librosa")
            structure = detect_structure_librosa(y, sr, duration)
    else:
        structure = detect_structure_librosa(y, sr, duration)

    update("Complete")

    return {
        "duration": round(duration, 2),
        "bpm": round(bpm, 1),
        "key": key_str,
        "camelot": camelot,
        "energy": round(energy, 3),
        "peaks": peaks,
        "structure": structure,
        "analysis_sources": {
            "bpm": bpm_source,
            "key": key_source,
            "structure": structure_source,
            "energy": "librosa",
            "peaks": "librosa",
        }
    }
