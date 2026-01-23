"""
BPM and beat detection using essentia.

Ported from audio-features with simplifications for lil chef.
"""

from pathlib import Path
import essentia.standard as es

# Constants
SAMPLE_RATE = 44100  # Required by RhythmExtractor2013
BPM_MIN = 70
BPM_MAX = 180


def detect_bpm(filepath: str | Path) -> dict:
    """
    Detect BPM using essentia's RhythmExtractor2013.

    Returns BPM normalized to DJ-friendly range (70-180).

    Args:
        filepath: Path to audio file

    Returns:
        Dict with bpm, bpm_confidence
    """
    filepath = str(Path(filepath))

    # Load audio
    audio = es.MonoLoader(filename=filepath, sampleRate=SAMPLE_RATE)()

    # Use RhythmExtractor2013 with degara method (fastest, accurate)
    rhythm = es.RhythmExtractor2013(method='degara')
    bpm_raw, beats, confidence, _, _ = rhythm(audio)

    # Normalize BPM to DJ-friendly range (70-180)
    bpm = float(bpm_raw)
    while bpm > BPM_MAX:
        bpm /= 2
    while bpm < BPM_MIN:
        bpm *= 2

    return {
        "bpm": round(bpm, 1),
        "bpm_confidence": round(float(confidence), 3) if confidence > 0 else 0.95,
    }


def detect_beats(filepath: str | Path) -> dict:
    """
    Detect individual beat timestamps.

    Args:
        filepath: Path to audio file

    Returns:
        Dict with beats (list of timestamps in seconds)
    """
    filepath = str(Path(filepath))

    # Load audio
    audio = es.MonoLoader(filename=filepath, sampleRate=SAMPLE_RATE)()

    # Use RhythmExtractor2013
    rhythm = es.RhythmExtractor2013(method='degara')
    _, beats, _, _, _ = rhythm(audio)

    # Convert to list of floats, rounded
    beat_times = [round(float(b), 3) for b in beats]

    return {
        "beats": beat_times,
    }
