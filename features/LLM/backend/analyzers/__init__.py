"""Audio analyzers for lil chef."""

from .bpm import detect_bpm, detect_beats
from .key import detect_key

# Note: structure analyzer is lazy-loaded in main.py due to heavy GPU dependencies
# Import it directly if needed: from analyzers.structure import detect_structure

__all__ = ["detect_bpm", "detect_beats", "detect_key"]
