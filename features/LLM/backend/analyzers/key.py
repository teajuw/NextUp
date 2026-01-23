"""
Key and Camelot detection using essentia.

Ported from audio-features with simplifications for lil chef.
"""

from pathlib import Path
import essentia.standard as es

SAMPLE_RATE = 44100

# Camelot wheel mapping
CAMELOT_MAJOR = {
    "C": "8B", "G": "9B", "D": "10B", "A": "11B", "E": "12B", "B": "1B",
    "F#": "2B", "Gb": "2B", "Db": "3B", "C#": "3B", "Ab": "4B", "G#": "4B",
    "Eb": "5B", "D#": "5B", "Bb": "6B", "A#": "6B", "F": "7B",
}

CAMELOT_MINOR = {
    "A": "8A", "E": "9A", "B": "10A", "F#": "11A", "Gb": "11A",
    "Db": "12A", "C#": "12A", "Ab": "1A", "G#": "1A", "Eb": "2A", "D#": "2A",
    "Bb": "3A", "A#": "3A", "F": "4A", "C": "5A", "G": "6A", "D": "7A",
}


def key_to_camelot(key: str, mode: str) -> str:
    """Convert musical key and mode to Camelot notation."""
    if mode == "minor":
        return CAMELOT_MINOR.get(key, "?")
    else:
        return CAMELOT_MAJOR.get(key, "?")


def detect_key(filepath: str | Path) -> dict:
    """
    Detect musical key using essentia's KeyExtractor.

    Returns key in standard notation and Camelot notation for DJ use.

    Args:
        filepath: Path to audio file

    Returns:
        Dict with key, mode, camelot, key_confidence
    """
    filepath = str(Path(filepath))

    # Load audio
    audio = es.MonoLoader(filename=filepath, sampleRate=SAMPLE_RATE)()

    # Use KeyExtractor
    key_extractor = es.KeyExtractor()
    key, mode, confidence = key_extractor(audio)

    # Convert to Camelot
    camelot = key_to_camelot(key, mode)

    return {
        "key": key,
        "mode": mode,
        "camelot": camelot,
        "key_confidence": round(float(confidence), 3),
    }
