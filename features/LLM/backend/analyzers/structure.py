"""
Structure analysis using allin1.

Detects song sections: intro, verse, chorus, drop, bridge, outro, etc.
Also provides beats and downbeats for precise alignment.

Internally uses demucs to separate stems (vocals, drums, bass, other),
which are stored and can be used for:
- Stem energy analysis (quantify presence per section)
- Stem playback in editor (mute/solo individual elements)
- PANNs analysis on isolated stems (better vocal/instrument detection)

Labels from HARMONIX_LABELS: start, end, intro, outro, break, bridge,
inst, solo, verse, chorus

NOTE: allin1 has complex dependencies (natten, madmom). If unavailable,
we return a stub response. Structure analysis can be added later.
"""

import warnings
from pathlib import Path
import os

# Suppress natten deprecation warnings (allin1 uses old API)
warnings.filterwarnings("ignore", module="natten")
warnings.filterwarnings("ignore", message=".*natten.*deprecated.*")

# Base directory for storing demucs stems
DEMIX_DIR = Path(__file__).parent.parent / "demix" / "htdemucs"

# Try to import allin1, but don't fail if unavailable
try:
    import allin1
    ALLIN1_AVAILABLE = True
except ImportError:
    ALLIN1_AVAILABLE = False
    print("WARNING: allin1 not available - structure analysis disabled")


def _get_duration_fallback(filepath: str) -> float:
    """Get audio duration using librosa when allin1 unavailable."""
    try:
        import librosa
        duration = librosa.get_duration(path=filepath)
        return round(duration, 3)
    except Exception:
        return 0.0


def _find_stems_dir(filepath: str) -> str | None:
    """Find the stems directory created by demucs for a given input file."""
    # Demucs stores stems in DEMIX_DIR/<stem_name>/
    # where stem_name is the input filename without extension
    stem_name = Path(filepath).stem

    stems_dir = DEMIX_DIR / stem_name
    if stems_dir.exists():
        # Verify all expected stems exist
        expected = ['vocals.wav', 'drums.wav', 'bass.wav', 'other.wav']
        if all((stems_dir / s).exists() for s in expected):
            return str(stems_dir)

    return None


def detect_structure(filepath: str | Path) -> dict:
    """
    Detect song structure (sections) using allin1.

    allin1 uses a deep learning model to segment tracks into
    musical sections like intro, verse, chorus, drop, outro.

    Internally runs demucs for stem separation - stems are stored
    in the demix directory and paths are returned.

    Note: This is the slowest analysis (~25s per track on GPU) but
    results are cached by the API.

    Args:
        filepath: Path to audio file

    Returns:
        Dict with:
            - duration: float (total track length in seconds)
            - bpm: float (detected BPM)
            - segments: list of {label, start, end}
            - beats: list of beat timestamps
            - downbeats: list of downbeat timestamps (beat 1 of each bar)
            - stems_dir: path to directory containing separated stems (or None)
    """
    filepath = str(Path(filepath))

    # If allin1 not available, return stub with just duration
    if not ALLIN1_AVAILABLE:
        return {
            "duration": _get_duration_fallback(filepath),
            "bpm": 0.0,
            "segments": [],
            "beats": [],
            "downbeats": [],
            "stems_dir": None,
        }

    # Run allin1 analysis with GPU
    # keep_byproducts=True preserves the separated stems for later use
    result = allin1.analyze(
        filepath,
        device="cuda",
        demix_dir=str(DEMIX_DIR.parent),  # Parent so it creates htdemucs subdirectory
        keep_byproducts=True
    )

    # Extract segments
    segments = []
    for segment in result.segments:
        segments.append({
            "label": segment.label,
            "start": round(segment.start, 3),
            "end": round(segment.end, 3),
        })

    # Get duration from last segment end, or from downbeats
    if segments:
        duration = segments[-1]["end"]
    elif result.downbeats:
        duration = result.downbeats[-1]
    else:
        duration = 0.0

    # Extract beats and downbeats for beat-aligned mixing
    beats = [round(float(b), 3) for b in result.beats]
    downbeats = [round(float(db), 3) for db in result.downbeats]

    # Find stems directory
    stems_dir = _find_stems_dir(filepath)

    return {
        "duration": round(duration, 3),
        "bpm": round(float(result.bpm), 1),
        "segments": segments,
        "beats": beats,
        "downbeats": downbeats,
        "stems_dir": stems_dir,
    }
