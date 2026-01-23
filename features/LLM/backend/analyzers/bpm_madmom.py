"""
BPM and beat detection using madmom.

madmom uses neural networks for beat tracking - considered best-in-class
for complex rhythms and fewer octave errors than DSP approaches.
"""

from pathlib import Path
import madmom

# Constants
BPM_MIN = 70
BPM_MAX = 180


def detect_bpm_madmom(filepath: str | Path) -> dict:
    """
    Detect BPM using madmom's RNN beat processor + DBN tracking.

    Args:
        filepath: Path to audio file

    Returns:
        Dict with bpm, beats (timestamps), beat_count
    """
    filepath = str(Path(filepath))

    # RNN beat processor - neural network approach
    proc = madmom.features.beats.RNNBeatProcessor()
    act = proc(filepath)

    # DBN beat tracking - finds most likely beat sequence
    dbn = madmom.features.beats.DBNBeatTrackingProcessor(fps=100)
    beats = dbn(act)

    # Calculate BPM from beat intervals
    if len(beats) > 1:
        intervals = []
        for i in range(1, len(beats)):
            intervals.append(beats[i] - beats[i - 1])
        avg_interval = sum(intervals) / len(intervals)
        bpm = 60.0 / avg_interval
    else:
        bpm = 0.0

    # Normalize BPM to DJ-friendly range (70-180)
    while bpm > BPM_MAX:
        bpm /= 2
    while bpm < BPM_MIN:
        bpm *= 2

    return {
        "bpm": round(bpm, 1),
        "beats": [round(float(b), 3) for b in beats],
        "beat_count": len(beats),
    }


def detect_downbeats_madmom(filepath: str | Path) -> dict:
    """
    Detect downbeats (bar boundaries) using madmom.

    Args:
        filepath: Path to audio file

    Returns:
        Dict with downbeats (timestamps), bar_count
    """
    filepath = str(Path(filepath))

    # RNN downbeat processor
    proc = madmom.features.downbeats.RNNDownBeatProcessor()
    act = proc(filepath)

    # DBN bar tracking
    dbn = madmom.features.downbeats.DBNDownBeatTrackingProcessor(
        beats_per_bar=[3, 4],  # Support 3/4 and 4/4 time
        fps=100
    )
    beats_with_positions = dbn(act)

    # Extract just the downbeats (beat position == 1)
    downbeats = []
    for beat_time, beat_position in beats_with_positions:
        if beat_position == 1:
            downbeats.append(round(float(beat_time), 3))

    return {
        "downbeats": downbeats,
        "bar_count": len(downbeats),
    }
