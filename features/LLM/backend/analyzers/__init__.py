"""Audio analyzers for lil chef."""

from .bpm import detect_bpm, detect_beats
from .key import detect_key
from .structure import detect_structure

__all__ = ["detect_bpm", "detect_beats", "detect_key", "detect_structure"]
