"""
Audio tagging using PANNs (Pretrained Audio Neural Networks).

Detects:
- Genre tags (electronic, hip hop, pop, etc.)
- Vocal type (singing, rapping, speech)
- Instruments (synth, guitar, piano) - run on isolated "other" stem for best results

Architecture: CNN14 trained on AudioSet (527 classes)
Speed: ~1s per track on GPU
"""

import csv
from pathlib import Path
from typing import Optional

import numpy as np

# Lazy load to avoid import time cost
_at_model = None
_sed_model = None
_labels = None

# AudioSet label categories relevant for DJ mixing
GENRE_LABELS = {
    'Pop music', 'Hip hop music', 'Rock music', 'Rhythm and blues',
    'Soul music', 'Reggae', 'Country', 'Funk', 'Folk music', 'Jazz',
    'Classical music', 'Electronic music', 'House music', 'Techno',
    'Dubstep', 'Drum and bass', 'Electronica', 'Disco', 'Trance music',
    'Ambient music', 'Heavy metal', 'Punk rock', 'Dance music'
}

VOCAL_LABELS = {
    'Singing', 'Male singing', 'Female singing', 'Rapping',
    'Speech', 'Male speech, man speaking', 'Female speech, woman speaking',
    'Choir', 'Vocal music'
}

INSTRUMENT_LABELS = {
    'Synthesizer', 'Electric guitar', 'Acoustic guitar', 'Guitar',
    'Piano', 'Keyboard (musical)', 'Organ', 'Strings', 'Violin',
    'Plucked string instrument', 'Sampler', 'Brass instrument',
    'Saxophone', 'Trumpet'
}


def _load_labels():
    """Load AudioSet class labels."""
    global _labels
    if _labels is not None:
        return _labels

    labels_file = Path.home() / "panns_data" / "class_labels_indices.csv"
    if not labels_file.exists():
        raise FileNotFoundError(
            f"PANNs labels not found at {labels_file}. "
            "Run PANNs inference once to download."
        )

    with open(labels_file, 'r') as f:
        reader = csv.reader(f)
        next(reader)  # Skip header
        _labels = [row[2] for row in reader]

    return _labels


def _get_audio_tagger():
    """Get or initialize the AudioTagging model."""
    global _at_model
    if _at_model is None:
        from panns_inference import AudioTagging
        _at_model = AudioTagging(checkpoint_path=None, device='cuda')
    return _at_model


def _get_sed_model():
    """Get or initialize the SoundEventDetection model."""
    global _sed_model
    if _sed_model is None:
        from panns_inference import SoundEventDetection
        _sed_model = SoundEventDetection(checkpoint_path=None, device='cuda')
    return _sed_model


def _extract_top_tags(output: np.ndarray, label_set: set, top_n: int = 5, threshold: float = 0.01) -> list[dict]:
    """Extract top tags from a category."""
    labels = _load_labels()
    results = []

    for idx, label in enumerate(labels):
        if label in label_set and output[idx] > threshold:
            results.append({
                "label": label,
                "confidence": round(float(output[idx]), 3)
            })

    results.sort(key=lambda x: -x["confidence"])
    return results[:top_n]


def detect_tags(filepath: str | Path, sr: int = 32000) -> dict:
    """
    Detect genre and other tags for a full track.

    Args:
        filepath: Path to audio file
        sr: Sample rate for loading (PANNs expects 32kHz)

    Returns:
        Dict with:
            - genres: list of {label, confidence}
            - embedding: 2048-dim numpy array
    """
    import librosa

    filepath = str(Path(filepath))

    # Load audio at 32kHz mono (PANNs requirement)
    audio, _ = librosa.load(filepath, sr=sr, mono=True)

    # Run inference
    at = _get_audio_tagger()
    clipwise_output, embedding = at.inference(audio[None, :])

    # Extract genre tags
    genres = _extract_top_tags(clipwise_output[0], GENRE_LABELS, top_n=5, threshold=0.02)

    return {
        "genres": genres,
        "embedding": embedding[0],  # Shape: (2048,)
    }


def detect_vocal_type(vocals_filepath: str | Path, sr: int = 32000) -> list[dict]:
    """
    Detect vocal type from isolated vocals stem.

    Run on the vocals.wav from demucs for best results.

    Args:
        vocals_filepath: Path to isolated vocals audio
        sr: Sample rate

    Returns:
        List of {label, confidence} for vocal types
    """
    import librosa

    filepath = str(Path(vocals_filepath))
    audio, _ = librosa.load(filepath, sr=sr, mono=True)

    at = _get_audio_tagger()
    clipwise_output, _ = at.inference(audio[None, :])

    return _extract_top_tags(clipwise_output[0], VOCAL_LABELS, top_n=5, threshold=0.01)


def detect_instruments(other_filepath: str | Path, sr: int = 32000) -> list[dict]:
    """
    Detect instruments from isolated "other" stem.

    Run on the other.wav from demucs for best results (excludes vocals/drums/bass).

    Args:
        other_filepath: Path to isolated "other" audio
        sr: Sample rate

    Returns:
        List of {label, confidence} for instruments
    """
    import librosa

    filepath = str(Path(other_filepath))
    audio, _ = librosa.load(filepath, sr=sr, mono=True)

    at = _get_audio_tagger()
    clipwise_output, _ = at.inference(audio[None, :])

    return _extract_top_tags(clipwise_output[0], INSTRUMENT_LABELS, top_n=5, threshold=0.01)


def detect_vocal_type_over_time(
    vocals_filepath: str | Path,
    segments: list[dict],
    sr: int = 32000
) -> list[dict]:
    """
    Detect vocal type for each segment using SED (Sound Event Detection).

    Args:
        vocals_filepath: Path to isolated vocals audio
        segments: List of segments from allin1, each with 'start' and 'end'
        sr: Sample rate

    Returns:
        List of {label, confidence} for each segment (same order as input)
    """
    import librosa

    filepath = str(Path(vocals_filepath))
    audio, _ = librosa.load(filepath, sr=sr, mono=True)
    duration = len(audio) / sr

    # Run SED for frame-by-frame predictions
    sed = _get_sed_model()
    framewise_output = sed.inference(audio[None, :])
    # Shape: (1, n_frames, 527)

    n_frames = framewise_output.shape[1]
    frame_duration = duration / n_frames

    labels = _load_labels()
    vocal_indices = [(idx, label) for idx, label in enumerate(labels) if label in VOCAL_LABELS]

    segment_vocals = []
    for seg in segments:
        start_frame = int(seg["start"] / frame_duration)
        end_frame = min(int(seg["end"] / frame_duration), n_frames)

        if end_frame <= start_frame:
            segment_vocals.append([])
            continue

        # Average predictions over segment
        segment_preds = framewise_output[0, start_frame:end_frame, :]
        avg_preds = np.mean(segment_preds, axis=0)

        # Get vocal type predictions
        results = []
        for idx, label in vocal_indices:
            if avg_preds[idx] > 0.02:
                results.append({
                    "label": label,
                    "confidence": round(float(avg_preds[idx]), 3)
                })

        results.sort(key=lambda x: -x["confidence"])
        segment_vocals.append(results[:3])  # Top 3 per segment

    return segment_vocals
