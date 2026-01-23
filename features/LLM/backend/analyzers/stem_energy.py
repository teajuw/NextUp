"""
Stem energy analysis for quantifying presence of vocals, drums, bass, other.

Uses RMS energy on demucs-separated stems to determine:
- How prominent each element is in each section
- Where instrumental breaks occur (low vocals)
- Where breakdowns happen (low drums)

This is essentially free computation (~0.1s) since we already have the stems.
"""

from pathlib import Path
from typing import Optional

import numpy as np


def compute_stem_energy(
    stem_filepath: str | Path,
    sr: int = 22050,
    hop_length: int = 512,
    frame_length: int = 2048
) -> tuple[np.ndarray, np.ndarray]:
    """
    Compute RMS energy over time for a stem.

    Args:
        stem_filepath: Path to stem audio file (wav)
        sr: Sample rate (lower = faster, 22050 is fine for energy)
        hop_length: Hop between frames
        frame_length: Window size for RMS

    Returns:
        Tuple of (rms_values, time_values)
    """
    import librosa

    filepath = str(Path(stem_filepath))
    audio, sr_actual = librosa.load(filepath, sr=sr)

    rms = librosa.feature.rms(y=audio, frame_length=frame_length, hop_length=hop_length)[0]
    times = librosa.frames_to_time(np.arange(len(rms)), sr=sr_actual, hop_length=hop_length)

    return rms, times


def analyze_stem_energy(
    stems_dir: str | Path,
    segments: list[dict],
    normalize: bool = True
) -> dict:
    """
    Analyze energy of all stems and compute per-segment presence.

    Args:
        stems_dir: Directory containing vocals.wav, drums.wav, bass.wav, other.wav
        segments: List of segments from allin1, each with 'start' and 'end'
        normalize: If True, normalize energy to 0-1 range

    Returns:
        Dict with:
            - segment_energy: list of dicts, one per segment, with vocals/drums/bass/other presence
            - overall: dict with overall energy stats
            - flags: derived flags like is_instrumental, is_breakdown per segment
    """
    stems_dir = Path(stems_dir)
    stem_names = ['vocals', 'drums', 'bass', 'other']

    # Load all stems
    stem_data = {}
    for name in stem_names:
        stem_path = stems_dir / f"{name}.wav"
        if not stem_path.exists():
            raise FileNotFoundError(f"Stem not found: {stem_path}")

        rms, times = compute_stem_energy(stem_path)
        stem_data[name] = {
            'rms': rms,
            'times': times,
            'max': float(np.max(rms)),
            'mean': float(np.mean(rms))
        }

    # Find global max for normalization
    if normalize:
        global_max = max(d['max'] for d in stem_data.values())
        if global_max > 0:
            for name in stem_data:
                stem_data[name]['normalized'] = stem_data[name]['rms'] / global_max
        else:
            for name in stem_data:
                stem_data[name]['normalized'] = stem_data[name]['rms']
    else:
        for name in stem_data:
            stem_data[name]['normalized'] = stem_data[name]['rms']

    # Helper to get average energy in a time range
    def get_energy(stem_name: str, start: float, end: float) -> float:
        times = stem_data[stem_name]['times']
        normalized = stem_data[stem_name]['normalized']
        mask = (times >= start) & (times < end)
        if np.sum(mask) == 0:
            return 0.0
        return float(np.mean(normalized[mask]))

    # Compute per-segment energy
    segment_energy = []
    for seg in segments:
        start, end = seg['start'], seg['end']

        energy = {
            'vocals': round(get_energy('vocals', start, end), 3),
            'drums': round(get_energy('drums', start, end), 3),
            'bass': round(get_energy('bass', start, end), 3),
            'other': round(get_energy('other', start, end), 3),
        }

        # Derive flags
        flags = []
        if energy['vocals'] < 0.1:
            flags.append('instrumental')
        if energy['drums'] < 0.15:
            flags.append('breakdown')
        if energy['vocals'] > 0.3 and energy['drums'] < 0.15:
            flags.append('acapella')
        if energy['drums'] > 0.4 and energy['bass'] > 0.3:
            flags.append('drop')

        energy['flags'] = flags
        segment_energy.append(energy)

    # Overall stats
    duration = stem_data['vocals']['times'][-1] if len(stem_data['vocals']['times']) > 0 else 0
    overall = {
        'duration': round(duration, 2),
        'vocals_mean': round(stem_data['vocals']['mean'], 3),
        'drums_mean': round(stem_data['drums']['mean'], 3),
        'bass_mean': round(stem_data['bass']['mean'], 3),
        'other_mean': round(stem_data['other']['mean'], 3),
    }

    return {
        'segment_energy': segment_energy,
        'overall': overall
    }


def find_transition_points(
    stems_dir: str | Path,
    min_duration: float = 4.0
) -> dict:
    """
    Find good transition points based on stem energy.

    Args:
        stems_dir: Directory containing stem wav files
        min_duration: Minimum duration of a transition-friendly section

    Returns:
        Dict with:
            - instrumental_sections: list of {start, end} where vocals are low
            - breakdown_sections: list of {start, end} where drums are low
    """
    stems_dir = Path(stems_dir)

    # Compute energy with finer resolution
    vocals_rms, times = compute_stem_energy(stems_dir / "vocals.wav")
    drums_rms, _ = compute_stem_energy(stems_dir / "drums.wav")

    # Normalize
    vocals_norm = vocals_rms / np.max(vocals_rms) if np.max(vocals_rms) > 0 else vocals_rms
    drums_norm = drums_rms / np.max(drums_rms) if np.max(drums_rms) > 0 else drums_rms

    # Find instrumental sections (vocals < 0.1)
    instrumental = []
    in_instrumental = False
    start_time = 0

    for i, (t, v) in enumerate(zip(times, vocals_norm)):
        if v < 0.1 and not in_instrumental:
            in_instrumental = True
            start_time = t
        elif v >= 0.1 and in_instrumental:
            in_instrumental = False
            if t - start_time >= min_duration:
                instrumental.append({
                    'start': round(start_time, 2),
                    'end': round(t, 2)
                })

    # Find breakdown sections (drums < 0.15)
    breakdowns = []
    in_breakdown = False
    start_time = 0

    for i, (t, d) in enumerate(zip(times, drums_norm)):
        if d < 0.15 and not in_breakdown:
            in_breakdown = True
            start_time = t
        elif d >= 0.15 and in_breakdown:
            in_breakdown = False
            if t - start_time >= min_duration:
                breakdowns.append({
                    'start': round(start_time, 2),
                    'end': round(t, 2)
                })

    return {
        'instrumental_sections': instrumental,
        'breakdown_sections': breakdowns
    }
