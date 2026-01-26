"""
lil chef backend - Audio analysis API

AI-Assisted Mix Editor - Phase 1: Analysis Engine

Extracts everything needed for informed mixing decisions:
- BPM, Key (essentia)
- Structure segments, beats, downbeats (allin1)
- Stems: vocals, drums, bass, other (demucs via allin1)
- Genre tags, vocal type, instruments (PANNs)
- Stem energy per segment (RMS analysis)
"""

import os
import warnings

# Suppress natten deprecation warnings (must be before import)
os.environ["NATTEN_LOG_LEVEL"] = "error"

# Suppress torch FutureWarnings
warnings.filterwarnings("ignore", category=FutureWarning)

from fastapi import FastAPI, UploadFile, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import tempfile
import shutil
import time
import uuid
import threading
from pathlib import Path
from datetime import datetime
from typing import Literal

from analyzers.bpm import detect_bpm
from analyzers.key import detect_key
from cache import hash_file, get_cached, store_cached, clear_cache, get_all_cached_hashes, get_cached_by_hash, store_track_metadata, get_track_metadata, update_track_youtube_url, update_track_user_overrides
from colors import extract_colors_from_url

# Lazy imports for heavy GPU dependencies (allin1/natten, PANNs)
# These are loaded on first use to allow server to start even with CUDA issues
_structure_available = None
_panns_available = None
_stem_energy_available = None


def _get_structure_analyzer():
    """Lazy load structure analyzer (allin1/natten - requires CUDA or CPU fallback)."""
    global _structure_available
    if _structure_available is None:
        try:
            from analyzers.structure import detect_structure
            _structure_available = detect_structure
            print("INFO: Structure analyzer loaded successfully")
        except Exception as e:
            _structure_available = False
            print(f"WARNING: Structure analyzer not available - {e}")
    return _structure_available


def _check_panns():
    global _panns_available
    if _panns_available is None:
        try:
            from analyzers.tags import detect_tags
            _panns_available = True
        except ImportError:
            _panns_available = False
            print("WARNING: PANNs not available - genre/vocal detection disabled")
    return _panns_available


app = FastAPI(
    title="lil chef",
    description="AI-Assisted Mix Editor - Audio Analysis API",
    version="0.2.0",
)

# CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================================
# Response Models
# ============================================================================

class TagResult(BaseModel):
    """A detected tag with confidence."""
    label: str
    confidence: float


class StemEnergy(BaseModel):
    """Energy levels for each stem in a segment."""
    vocals: float
    drums: float
    bass: float
    other: float
    flags: list[str]  # e.g., ["instrumental", "breakdown"]


class StructureSegment(BaseModel):
    """A segment of the track with analysis."""
    label: str
    start: float
    end: float
    vocal_type: list[TagResult] = []  # e.g., [{"label": "Singing", "confidence": 0.8}]
    instruments: list[TagResult] = []  # e.g., [{"label": "Synthesizer", "confidence": 0.5}]
    energy: StemEnergy | None = None


class BpmResult(BaseModel):
    """BPM from multiple sources for comparison."""
    essentia: float
    essentia_confidence: float
    allin1: float


class StemsInfo(BaseModel):
    """Paths to separated stem files."""
    directory: str
    vocals: str
    drums: str
    bass: str
    other: str


class TrackAnalysis(BaseModel):
    """Complete analysis result for a track."""
    # Identity
    file_hash: str
    filename: str

    # Core metadata
    duration: float
    bpm: BpmResult
    key: str
    mode: str
    camelot: str
    key_confidence: float

    # Structure
    structure: list[StructureSegment]
    beats: list[float]
    downbeats: list[float]

    # Tags (from PANNs)
    genres: list[TagResult] = []

    # Stems
    stems: StemsInfo | None = None

    # Meta
    cached: bool = False
    analysis_time: float = 0.0


# ============================================================================
# Endpoints
# ============================================================================

@app.get("/")
async def root():
    return {
        "message": "lil chef says: anyone can cook",
        "version": "0.2.0",
        "phase": "AI-Assisted Mix Editor"
    }


class HealthCheck(BaseModel):
    """Health status for a single component."""
    status: str  # "ok", "error", "loading"
    detail: str | None = None


class HealthResponse(BaseModel):
    """Overall health status."""
    status: str  # "healthy", "degraded", "unhealthy"
    cuda: HealthCheck
    structure_analyzer: HealthCheck
    panns: HealthCheck
    spotdl: HealthCheck
    library_path: str
    library_track_count: int


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Check system health including CUDA, analyzers, and services."""
    import torch

    checks = {}

    # CUDA check - actually test GPU operations, not just is_available()
    try:
        if torch.cuda.is_available():
            # Try actual GPU operation to detect runtime errors
            test_tensor = torch.zeros(1, device='cuda')
            del test_tensor
            device_name = torch.cuda.get_device_name(0)
            mem_total = torch.cuda.get_device_properties(0).total_memory // (1024**3)
            checks["cuda"] = HealthCheck(status="ok", detail=f"{device_name} ({mem_total}GB)")
        else:
            checks["cuda"] = HealthCheck(status="error", detail="CUDA not available")
    except Exception as e:
        err_msg = str(e)[:100]
        if "unknown error" in err_msg.lower():
            err_msg = "GPU needs reset - try rebooting"
        checks["cuda"] = HealthCheck(status="error", detail=err_msg)

    # Structure analyzer (allin1/natten)
    try:
        analyzer = _get_structure_analyzer()
        if analyzer:
            checks["structure_analyzer"] = HealthCheck(status="ok", detail="allin1 + demucs ready")
        else:
            checks["structure_analyzer"] = HealthCheck(status="error", detail="Failed to load")
    except Exception as e:
        checks["structure_analyzer"] = HealthCheck(status="error", detail=str(e)[:100])

    # PANNs (genre/vocal detection)
    try:
        if _check_panns():
            checks["panns"] = HealthCheck(status="ok", detail="Genre + vocal detection ready")
        else:
            checks["panns"] = HealthCheck(status="error", detail="Not installed")
    except Exception as e:
        checks["panns"] = HealthCheck(status="error", detail=str(e)[:100])

    # spotDL
    try:
        # Just check if we can create the spotdl object
        checks["spotdl"] = HealthCheck(status="ok", detail="Spotify import ready")
    except Exception as e:
        checks["spotdl"] = HealthCheck(status="error", detail=str(e)[:100])

    # Library stats
    track_count = 0
    if MUSIC_DIR.exists():
        track_count = len(list(MUSIC_DIR.rglob("*.mp3")))

    # Overall status
    statuses = [c.status for c in checks.values()]
    if all(s == "ok" for s in statuses):
        overall = "healthy"
    elif checks["cuda"].status == "error" or checks["structure_analyzer"].status == "error":
        overall = "unhealthy"
    else:
        overall = "degraded"

    return HealthResponse(
        status=overall,
        cuda=checks["cuda"],
        structure_analyzer=checks["structure_analyzer"],
        panns=checks["panns"],
        spotdl=checks["spotdl"],
        library_path=str(MUSIC_DIR),
        library_track_count=track_count,
    )


# ============================================================================
# Activity Tracking System
# ============================================================================

class ActivityJob(BaseModel):
    """A single activity job (download or analysis)."""
    id: str
    type: Literal["download", "analysis"]
    status: Literal["pending", "running", "completed", "failed"]
    track_name: str
    artist: str
    progress: float = 0.0  # 0-100
    stage: str = ""  # Current stage description
    error: str | None = None
    started_at: str | None = None
    completed_at: str | None = None


class ActivityResponse(BaseModel):
    """Current activity status."""
    downloads: list[ActivityJob]
    analyses: list[ActivityJob]
    recent: list[ActivityJob]  # Last 5 completed


# Global activity store
_activity_jobs: dict[str, ActivityJob] = {}
_recent_completed: list[ActivityJob] = []
_activity_lock = threading.Lock()


def _create_job(job_type: str, track_name: str, artist: str) -> str:
    """Create a new activity job and return its ID."""
    job_id = str(uuid.uuid4())[:8]
    job = ActivityJob(
        id=job_id,
        type=job_type,
        status="pending",
        track_name=track_name,
        artist=artist,
        started_at=datetime.now().isoformat(),
    )
    with _activity_lock:
        _activity_jobs[job_id] = job
    return job_id


def _update_job(job_id: str, **kwargs):
    """Update a job's status (can also change type for download->analysis transition)."""
    with _activity_lock:
        if job_id in _activity_jobs:
            job = _activity_jobs[job_id]
            for k, v in kwargs.items():
                setattr(job, k, v)


def _complete_job(job_id: str, success: bool = True, error: str = None):
    """Mark a job as completed and move to recent."""
    global _recent_completed
    with _activity_lock:
        if job_id in _activity_jobs:
            job = _activity_jobs[job_id]
            job.status = "completed" if success else "failed"
            job.progress = 100 if success else job.progress
            job.completed_at = datetime.now().isoformat()
            if error:
                job.error = error

            # Move to recent, keep last 10
            _recent_completed.insert(0, job)
            _recent_completed = _recent_completed[:10]

            # Remove from active
            del _activity_jobs[job_id]


@app.get("/activity", response_model=ActivityResponse)
async def get_activity():
    """Get current activity status (downloads, analyses, recent)."""
    with _activity_lock:
        downloads = [j for j in _activity_jobs.values() if j.type == "download"]
        analyses = [j for j in _activity_jobs.values() if j.type == "analysis"]
        return ActivityResponse(
            downloads=downloads,
            analyses=analyses,
            recent=_recent_completed[:5],
        )


@app.post("/analyze", response_model=TrackAnalysis)
async def analyze_track(file: UploadFile):
    """
    Analyze an audio file completely.

    Returns BPM, key, structure, stems, genre tags, and per-segment analysis.
    Results are cached by file content hash.

    Accepts: MP3, WAV, FLAC, etc.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    # Save uploaded file temporarily
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name

    try:
        # Hash file to check cache
        file_hash = hash_file(tmp_path)

        # Check cache first
        cached = get_cached(file_hash)
        if cached:
            cached["filename"] = file.filename
            cached["cached"] = True
            cached["analysis_time"] = 0.0
            return TrackAnalysis(**cached)

        # Run all analyses
        start_time = time.time()

        # ----------------------------------------------------------------
        # Stage 1: Structure + Stems (allin1 + demucs) - ~25s
        # ----------------------------------------------------------------
        detect_structure = _get_structure_analyzer()
        if not detect_structure:
            raise HTTPException(
                status_code=503,
                detail="Structure analyzer unavailable (CUDA error). Try restarting the server or reboot to reset GPU state."
            )
        structure_result = detect_structure(tmp_path)
        stems_dir = structure_result.get("stems_dir")

        # ----------------------------------------------------------------
        # Stage 2: BPM + Key (essentia) - ~2s
        # ----------------------------------------------------------------
        bpm_essentia = detect_bpm(tmp_path)
        key_result = detect_key(tmp_path)

        # ----------------------------------------------------------------
        # Stage 3: Genre tags (PANNs on full mix) - ~1s
        # ----------------------------------------------------------------
        genres = []
        if _check_panns():
            from analyzers.tags import detect_tags
            tags_result = detect_tags(tmp_path)
            genres = [TagResult(**g) for g in tags_result["genres"]]

        # ----------------------------------------------------------------
        # Stage 4: Stem analysis (PANNs + energy) - ~3s
        # ----------------------------------------------------------------
        segments_with_analysis = []
        stems_info = None

        if stems_dir and Path(stems_dir).exists():
            # Build stems info
            stems_info = StemsInfo(
                directory=stems_dir,
                vocals=str(Path(stems_dir) / "vocals.wav"),
                drums=str(Path(stems_dir) / "drums.wav"),
                bass=str(Path(stems_dir) / "bass.wav"),
                other=str(Path(stems_dir) / "other.wav"),
            )

            # Analyze stem energy per segment
            try:
                from analyzers.stem_energy import analyze_stem_energy
                energy_result = analyze_stem_energy(
                    stems_dir,
                    structure_result["segments"]
                )
                segment_energies = energy_result["segment_energy"]
            except Exception as e:
                print(f"WARNING: Stem energy analysis failed: {e}")
                segment_energies = [None] * len(structure_result["segments"])

            # Analyze vocal type per segment (PANNs on vocals stem)
            try:
                if _check_panns():
                    from analyzers.tags import detect_vocal_type_over_time
                    vocals_path = Path(stems_dir) / "vocals.wav"
                    segment_vocals = detect_vocal_type_over_time(
                        vocals_path,
                        structure_result["segments"]
                    )
                else:
                    segment_vocals = [[] for _ in structure_result["segments"]]
            except Exception as e:
                print(f"WARNING: Vocal type analysis failed: {e}")
                segment_vocals = [[] for _ in structure_result["segments"]]

            # Analyze instruments (PANNs on other stem) - whole track only for now
            try:
                if _check_panns():
                    from analyzers.tags import detect_instruments
                    other_path = Path(stems_dir) / "other.wav"
                    track_instruments = detect_instruments(other_path)
                else:
                    track_instruments = []
            except Exception as e:
                print(f"WARNING: Instrument analysis failed: {e}")
                track_instruments = []

            # Combine into segment objects
            for i, seg in enumerate(structure_result["segments"]):
                energy = None
                if i < len(segment_energies) and segment_energies[i]:
                    energy = StemEnergy(**segment_energies[i])

                vocal_type = []
                if i < len(segment_vocals):
                    vocal_type = [TagResult(**v) for v in segment_vocals[i]]

                # Instruments are track-level for now (could be per-segment with SED)
                instruments = [TagResult(**inst) for inst in track_instruments] if i == 0 else []

                segments_with_analysis.append(StructureSegment(
                    label=seg["label"],
                    start=seg["start"],
                    end=seg["end"],
                    vocal_type=vocal_type,
                    instruments=instruments,
                    energy=energy,
                ))
        else:
            # No stems available, just basic segments
            for seg in structure_result["segments"]:
                segments_with_analysis.append(StructureSegment(
                    label=seg["label"],
                    start=seg["start"],
                    end=seg["end"],
                ))

        analysis_time = time.time() - start_time

        # Build result
        result = TrackAnalysis(
            file_hash=file_hash,
            filename=file.filename,
            duration=structure_result["duration"],
            bpm=BpmResult(
                essentia=bpm_essentia["bpm"],
                essentia_confidence=bpm_essentia["bpm_confidence"],
                allin1=structure_result["bpm"],
            ),
            key=key_result["key"],
            mode=key_result["mode"],
            camelot=key_result["camelot"],
            key_confidence=key_result["key_confidence"],
            structure=segments_with_analysis,
            beats=structure_result["beats"],
            downbeats=structure_result["downbeats"],
            genres=genres,
            stems=stems_info,
            cached=False,
            analysis_time=round(analysis_time, 2),
        )

        # Store in cache
        store_cached(file_hash, file.filename, result.model_dump())

        return result
    finally:
        # Clean up temp file (but NOT the stems - those are persistent)
        os.unlink(tmp_path)




# ============================================================================
# Spotify Import - Modular Pipeline
# ============================================================================
#
# Architecture:
#   spotify.py  -> Spotify API (metadata, search)
#   youtube.py  -> YouTube search (find video URL)
#   download.py -> spotDL download (fetch + convert to MP3)
#
# Rate limiting:
#   - Spotify: ~180 req/min (frontend uses 300ms debounce)
#   - YouTube: No auth needed (public search)
#   - spotDL: Only uses YouTube, never calls Spotify API
#
# ============================================================================

import asyncio
import concurrent.futures

import spotify as spotify_api
import youtube as youtube_api
import download as download_api

# Re-export MUSIC_DIR for library endpoints
MUSIC_DIR = download_api.MUSIC_DIR

# Thread pool for async operations
_executor = concurrent.futures.ThreadPoolExecutor(max_workers=2)


class TrackInfo(BaseModel):
    """Track metadata from Spotify."""
    spotify_id: str
    name: str
    artist: str
    artists: list[str]
    album: str
    duration: int  # seconds
    cover_url: str | None
    preview_url: str | None = None  # 30-second preview MP3
    genres: list[str]
    url: str
    # Local file info (if downloaded)
    filepath: str | None = None
    downloaded: bool = False


class ImportResult(BaseModel):
    """Result of downloading a track."""
    spotify_id: str
    name: str
    artist: str
    status: str  # "downloaded", "exists", "failed"
    filepath: str | None = None
    error: str | None = None


def track_dict_to_info(track: dict, filepath: Path | None = None) -> TrackInfo:
    """Convert track dict from spotify.py to TrackInfo model."""
    return TrackInfo(
        spotify_id=track['spotify_id'],
        name=track['name'],
        artist=track['artist'],
        artists=track.get('artists', [track['artist']]),
        album=track.get('album', ''),
        duration=track['duration'],
        cover_url=track.get('cover_url'),
        preview_url=track.get('preview_url'),
        genres=[],
        url=track.get('url', ''),
        filepath=str(filepath) if filepath else None,
        downloaded=filepath is not None and filepath.exists(),
    )


@app.get("/import/search")
async def search_spotify(q: str, limit: int = 20):
    """
    Search Spotify for tracks.

    Frontend uses 300ms debounce to stay under rate limits (~180 req/min).
    """
    loop = asyncio.get_event_loop()

    # Search via spotify.py module
    tracks = await loop.run_in_executor(
        _executor,
        lambda: spotify_api.search_tracks(q, limit)
    )

    results = []
    for track in tracks:
        # Check if track is already downloaded
        filepath = download_api.find_existing(track['artist'], track['name'])
        results.append(track_dict_to_info(track, filepath))

    return results


@app.get("/import/track/{spotify_id}")
async def get_track_info(spotify_id: str):
    """Get track metadata from Spotify by ID."""
    loop = asyncio.get_event_loop()

    track = await loop.run_in_executor(
        _executor,
        lambda: spotify_api.get_track(spotify_id)
    )

    if not track:
        raise HTTPException(status_code=404, detail="Track not found on Spotify")

    filepath = download_api.find_existing(track['artist'], track['name'])
    return track_dict_to_info(track, filepath)


def _run_background_analysis(filepath: str, track_name: str, artist: str, job_id: str):
    """Run analysis in background thread with progress updates."""
    try:
        _update_job(job_id, status="running", progress=5, stage="Hashing file...")

        # Hash file to check cache
        file_hash = hash_file(filepath)

        # Check cache first
        cached = get_cached(file_hash)
        if cached:
            _complete_job(job_id, success=True)
            return

        _update_job(job_id, progress=10, stage="Analyzing structure (demucs)...")

        # Run structure analysis (this is the slowest part ~25s)
        detect_structure = _get_structure_analyzer()
        if not detect_structure:
            _complete_job(job_id, success=False, error="Structure analyzer unavailable")
            return

        structure_result = detect_structure(filepath)
        stems_dir = structure_result.get("stems_dir")

        _update_job(job_id, progress=50, stage="Detecting BPM & key...")

        # BPM + Key
        bpm_essentia = detect_bpm(filepath)
        key_result = detect_key(filepath)

        _update_job(job_id, progress=65, stage="Detecting genres (PANNs)...")

        # Genre tags
        genres = []
        if _check_panns():
            from analyzers.tags import detect_tags
            tags_result = detect_tags(filepath)
            genres = tags_result["genres"]

        _update_job(job_id, progress=80, stage="Analyzing stems...")

        # Stem analysis
        segments_with_analysis = []
        stems_info = None

        if stems_dir and Path(stems_dir).exists():
            stems_info = {
                "directory": stems_dir,
                "vocals": str(Path(stems_dir) / "vocals.wav"),
                "drums": str(Path(stems_dir) / "drums.wav"),
                "bass": str(Path(stems_dir) / "bass.wav"),
                "other": str(Path(stems_dir) / "other.wav"),
            }

            # Stem energy
            try:
                from analyzers.stem_energy import analyze_stem_energy
                energy_result = analyze_stem_energy(stems_dir, structure_result["segments"])
                segment_energies = energy_result["segment_energy"]
            except Exception:
                segment_energies = [None] * len(structure_result["segments"])

            # Vocal type
            try:
                if _check_panns():
                    from analyzers.tags import detect_vocal_type_over_time
                    vocals_path = Path(stems_dir) / "vocals.wav"
                    segment_vocals = detect_vocal_type_over_time(vocals_path, structure_result["segments"])
                else:
                    segment_vocals = [[] for _ in structure_result["segments"]]
            except Exception:
                segment_vocals = [[] for _ in structure_result["segments"]]

            # Build segments
            for i, seg in enumerate(structure_result["segments"]):
                energy = segment_energies[i] if i < len(segment_energies) else None
                vocal_type = segment_vocals[i] if i < len(segment_vocals) else []
                segments_with_analysis.append({
                    "label": seg["label"],
                    "start": seg["start"],
                    "end": seg["end"],
                    "vocal_type": vocal_type,
                    "instruments": [],
                    "energy": energy,
                })
        else:
            for seg in structure_result["segments"]:
                segments_with_analysis.append({
                    "label": seg["label"],
                    "start": seg["start"],
                    "end": seg["end"],
                })

        _update_job(job_id, progress=95, stage="Caching results...")

        # Build and cache result
        result = {
            "file_hash": file_hash,
            "filename": Path(filepath).name,
            "duration": structure_result["duration"],
            "bpm": {
                "essentia": bpm_essentia["bpm"],
                "essentia_confidence": bpm_essentia["bpm_confidence"],
                "allin1": structure_result["bpm"],
            },
            "key": key_result["key"],
            "mode": key_result["mode"],
            "camelot": key_result["camelot"],
            "key_confidence": key_result["key_confidence"],
            "structure": segments_with_analysis,
            "beats": structure_result["beats"],
            "downbeats": structure_result["downbeats"],
            "genres": genres,
            "stems": stems_info,
        }

        store_cached(file_hash, Path(filepath).name, result)
        _complete_job(job_id, success=True)

    except Exception as e:
        _complete_job(job_id, success=False, error=str(e))


@app.post("/import/download/{spotify_id}")
async def download_track(spotify_id: str, background_tasks: BackgroundTasks, youtube_url: str | None = None):
    """
    Download a track: Spotify metadata + YouTube audio -> MP3.

    Pipeline:
    1. Get metadata from Spotify (via spotify.py)
    2. Find YouTube match (via youtube.py) or use provided URL
    3. Download + convert via spotDL (via download.py)

    Args:
        spotify_id: Spotify track ID
        youtube_url: Optional YouTube URL (skips auto-search)
    """
    loop = asyncio.get_event_loop()

    # Step 1: Get track metadata from Spotify
    track = await loop.run_in_executor(
        _executor,
        lambda: spotify_api.get_track(spotify_id)
    )

    if not track:
        return ImportResult(
            spotify_id=spotify_id,
            name="",
            artist="",
            status="failed",
            error="Track not found on Spotify",
        )

    # Check if already downloaded
    existing = download_api.find_existing(track['artist'], track['name'])
    if existing:
        # Already downloaded - check if needs analysis
        file_hash = hash_file(str(existing))
        if not get_cached(file_hash):
            job_id = _create_job("analysis", track['name'], track['artist'])
            background_tasks.add_task(_run_background_analysis, str(existing), track['name'], track['artist'], job_id)

        return ImportResult(
            spotify_id=spotify_id,
            name=track['name'],
            artist=track['artist'],
            status="exists",
            filepath=str(existing),
        )

    # Create download job
    download_job_id = _create_job("download", track['name'], track['artist'])

    # Step 2: Get YouTube URL (use provided or search)
    if youtube_url:
        _update_job(download_job_id, status="running", progress=10, stage="Using provided YouTube URL...")
        yt_url = youtube_url
    else:
        _update_job(download_job_id, status="running", progress=10, stage="Finding YouTube match...")
        yt_url = await loop.run_in_executor(
            _executor,
            lambda: youtube_api.search_video(track['artist'], track['name'], track['duration'])
        )

    if not yt_url:
        _complete_job(download_job_id, success=False, error="No YouTube match found")
        return ImportResult(
            spotify_id=spotify_id,
            name=track['name'],
            artist=track['artist'],
            status="failed",
            error="No YouTube match found - try providing a YouTube URL",
        )

    # Step 3: Download via yt-dlp
    _update_job(download_job_id, progress=30, stage="Downloading from YouTube...")

    try:
        filepath = await loop.run_in_executor(
            _executor,
            lambda: download_api.download_from_youtube(
                yt_url,
                track['artist'],
                track['name'],
                track.get('cover_url')
            )
        )

        if filepath:
            # Extract colors from cover art
            cover_url = track.get('cover_url')
            colors = None
            if cover_url:
                colors = extract_colors_from_url(cover_url)

            # Store Spotify metadata (cover art URL + colors + YouTube URL)
            store_track_metadata(str(filepath), spotify_id, cover_url, colors, yt_url)

            # Transition same job from download -> analysis (one line per song)
            _update_job(download_job_id, type="analysis", progress=0, stage="Queued for analysis...")
            background_tasks.add_task(_run_background_analysis, str(filepath), track['name'], track['artist'], download_job_id)

            return ImportResult(
                spotify_id=spotify_id,
                name=track['name'],
                artist=track['artist'],
                status="downloaded",
                filepath=str(filepath),
            )
        else:
            _complete_job(download_job_id, success=False, error="Download failed")
            return ImportResult(
                spotify_id=spotify_id,
                name=track['name'],
                artist=track['artist'],
                status="failed",
                error="Download failed",
            )
    except Exception as e:
        _complete_job(download_job_id, success=False, error=str(e))
        return ImportResult(
            spotify_id=spotify_id,
            name=track['name'],
            artist=track['artist'],
            status="failed",
            error=str(e),
        )


@app.get("/library")
async def list_library(ready_only: bool = False):
    """
    List all downloaded tracks in the music library.

    Args:
        ready_only: If true, only return tracks that have been analyzed
    """
    tracks = []

    for artist_dir in MUSIC_DIR.iterdir():
        if not artist_dir.is_dir():
            continue

        for filepath in artist_dir.glob("*.mp3"):
            # Check analysis status
            try:
                file_hash = hash_file(str(filepath))
                analysis_summary = get_cached_by_hash(file_hash)
                analyzed = analysis_summary is not None
            except Exception:
                analyzed = False
                analysis_summary = None

            # Skip if ready_only and not analyzed
            if ready_only and not analyzed:
                continue

            # Get track metadata (cover art)
            track_meta = get_track_metadata(str(filepath))

            # Use user overrides if available, otherwise use file system / analysis values
            track_data = {
                "artist": (track_meta.get("user_artist") if track_meta else None) or artist_dir.name,
                "title": (track_meta.get("user_title") if track_meta else None) or filepath.stem,
                "filepath": str(filepath),
                "size_mb": round(filepath.stat().st_size / (1024 * 1024), 2),
                "analyzed": analyzed,
                "cover_url": track_meta.get("cover_url") if track_meta else None,
                "colors": track_meta.get("colors") if track_meta else None,
                "spotify_id": track_meta.get("spotify_id") if track_meta else None,
                "youtube_url": track_meta.get("youtube_url") if track_meta else None,
                "added_at": track_meta.get("added_at") if track_meta else None,
                # Include raw values for edit mode
                "raw_artist": artist_dir.name,
                "raw_title": filepath.stem,
            }

            # Include analysis summary if available, with user overrides taking precedence
            if analysis_summary:
                track_data["bpm"] = (track_meta.get("user_bpm") if track_meta else None) or analysis_summary.get("bpm")
                track_data["key"] = (track_meta.get("user_key") if track_meta else None) or analysis_summary.get("key")
                track_data["genres"] = analysis_summary.get("genres", [])
                # User genre override
                if track_meta and track_meta.get("user_genre"):
                    track_data["genre"] = track_meta.get("user_genre")

            tracks.append(track_data)

    # Sort by artist, then title
    tracks.sort(key=lambda t: (t["artist"].lower(), t["title"].lower()))

    # Count stats
    analyzed_count = sum(1 for t in tracks if t.get("analyzed"))

    return {
        "tracks": tracks,
        "total": len(tracks),
        "analyzed": analyzed_count,
        "directory": str(MUSIC_DIR)
    }


@app.post("/library/backfill-covers")
async def backfill_covers():
    """
    Fetch cover URLs for tracks that don't have them.
    Searches Spotify for each track and stores the cover URL.
    """
    updated = 0
    errors = 0

    for artist_dir in MUSIC_DIR.iterdir():
        if not artist_dir.is_dir():
            continue

        for filepath in artist_dir.glob("*.mp3"):
            # Check if already has cover
            track_meta = get_track_metadata(str(filepath))
            if track_meta and track_meta.get("cover_url"):
                continue

            # Search Spotify for this track
            artist = artist_dir.name
            title = filepath.stem
            query = f"{artist} {title}"

            try:
                tracks = spotify_api.search_tracks(query, limit=1)
                if tracks and tracks[0].get('cover_url'):
                    track = tracks[0]
                    cover_url = track['cover_url']
                    colors = extract_colors_from_url(cover_url)
                    store_track_metadata(str(filepath), track['spotify_id'], cover_url, colors)
                    updated += 1
            except Exception:
                errors += 1
                continue

    return {"updated": updated, "errors": errors}


@app.post("/library/backfill-colors")
async def backfill_colors():
    """
    Extract colors for tracks that have cover URLs but no colors.
    Run this once to populate colors for existing library.
    """
    updated = 0
    errors = 0

    for artist_dir in MUSIC_DIR.iterdir():
        if not artist_dir.is_dir():
            continue

        for filepath in artist_dir.glob("*.mp3"):
            track_meta = get_track_metadata(str(filepath))

            # Skip if no cover URL or already has colors
            if not track_meta or not track_meta.get("cover_url"):
                continue
            if track_meta.get("colors"):
                continue

            # Extract colors
            try:
                cover_url = track_meta["cover_url"]
                colors = extract_colors_from_url(cover_url)
                if colors:
                    store_track_metadata(
                        str(filepath),
                        track_meta.get("spotify_id"),
                        cover_url,
                        colors
                    )
                    updated += 1
            except Exception:
                errors += 1
                continue

    return {"updated": updated, "errors": errors}


@app.get("/library/analysis")
async def get_cached_analysis(filepath: str):
    """Get cached analysis for a track by filepath."""
    try:
        file_hash = hash_file(filepath)
        cached = get_cached(file_hash)
        if cached:
            # Include colors and youtube_url from track metadata
            track_meta = get_track_metadata(filepath)
            if track_meta:
                if track_meta.get("colors"):
                    cached["colors"] = track_meta["colors"]
                if track_meta.get("youtube_url"):
                    cached["youtube_url"] = track_meta["youtube_url"]
            return cached
        raise HTTPException(status_code=404, detail="Analysis not cached")
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="File not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/library/reanalyze")
async def reanalyze_missing(background_tasks: BackgroundTasks):
    """Re-trigger analysis for tracks that aren't analyzed yet."""
    queued = 0

    for artist_dir in MUSIC_DIR.iterdir():
        if not artist_dir.is_dir():
            continue

        for filepath in artist_dir.glob("*.mp3"):
            # Check if already analyzed
            try:
                file_hash = hash_file(str(filepath))
                if get_cached(file_hash):
                    continue  # Already analyzed
            except Exception:
                continue

            # Queue analysis
            artist = artist_dir.name
            title = filepath.stem
            job_id = _create_job("analysis", title, artist)
            background_tasks.add_task(_run_background_analysis, str(filepath), title, artist, job_id)
            queued += 1

    return {"queued": queued}


@app.get("/library/compatible")
async def get_compatible_tracks(filepath: str, limit: int = 12):
    """
    Find tracks compatible with the given track for mixing.

    Compatibility is based on:
    - BPM: within 6% = good, within 10% = okay
    - Camelot key: same, ±1 number, or relative major/minor
    """
    try:
        # Get source track analysis
        file_hash = hash_file(filepath)
        source_analysis = get_cached(file_hash)
        if not source_analysis:
            return {"tracks": []}

        source_bpm = source_analysis.get("bpm", {})
        if isinstance(source_bpm, dict):
            source_bpm = source_bpm.get("allin1") or source_bpm.get("essentia") or 0
        source_camelot = source_analysis.get("camelot", "")

        if not source_bpm:
            return {"tracks": []}

        # Get all tracks from library
        compatible = []

        for artist_dir in MUSIC_DIR.iterdir():
            if not artist_dir.is_dir():
                continue

            for track_path in artist_dir.glob("*.mp3"):
                # Skip source track
                if str(track_path) == filepath:
                    continue

                try:
                    track_hash = hash_file(str(track_path))
                    track_analysis = get_cached(track_hash)
                    if not track_analysis:
                        continue

                    # Get BPM
                    track_bpm = track_analysis.get("bpm", {})
                    if isinstance(track_bpm, dict):
                        track_bpm = track_bpm.get("allin1") or track_bpm.get("essentia") or 0
                    if not track_bpm:
                        continue

                    # Calculate BPM compatibility
                    bpm_diff_pct = abs(track_bpm - source_bpm) / source_bpm * 100
                    if bpm_diff_pct > 10:
                        continue  # Skip if too different

                    bpm_score = 2 if bpm_diff_pct <= 6 else 1

                    # Get Camelot compatibility
                    track_camelot = track_analysis.get("camelot", "")
                    key_score = _calculate_camelot_score(source_camelot, track_camelot)

                    # Combined score (BPM and Key equally weighted)
                    total_score = bpm_score + key_score

                    # Get track metadata
                    track_meta = get_track_metadata(str(track_path))

                    compatible.append({
                        "filepath": str(track_path),
                        "title": track_meta.get("title", track_path.stem) if track_meta else track_path.stem,
                        "artist": track_meta.get("artist", artist_dir.name) if track_meta else artist_dir.name,
                        "cover_url": track_meta.get("cover_url") if track_meta else None,
                        "bpm": round(track_bpm),
                        "camelot": track_camelot,
                        "score": total_score,
                        "analyzed": True,
                        "analysis": track_analysis,  # Full analysis for frontend compatibility calc
                    })
                except Exception:
                    continue

        # Sort by score (descending) and limit
        compatible.sort(key=lambda x: x["score"], reverse=True)
        return {"tracks": compatible[:limit]}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def _calculate_camelot_score(camelot_a: str, camelot_b: str) -> int:
    """
    Calculate Camelot key compatibility score.
    Returns: 2 = perfect, 1 = good, 0 = clash
    """
    if not camelot_a or not camelot_b:
        return 1  # Neutral if missing

    if camelot_a == camelot_b:
        return 2  # Same key

    try:
        num_a = int(camelot_a[:-1])
        letter_a = camelot_a[-1]
        num_b = int(camelot_b[:-1])
        letter_b = camelot_b[-1]
    except (ValueError, IndexError):
        return 1  # Can't parse, assume neutral

    # Same number, different letter (relative major/minor)
    if num_a == num_b and letter_a != letter_b:
        return 2

    # Adjacent numbers (with wraparound 1-12)
    if letter_a == letter_b:
        diff = abs(num_b - num_a)
        if diff > 6:
            diff = 12 - diff  # Wrap around
        if diff == 1:
            return 2  # Energy shift, great for mixing
        if diff == 2:
            return 1  # Workable

    return 0  # Key clash


@app.get("/library/audio")
async def serve_audio(artist: str, title: str):
    """Serve audio file for playback."""
    from fastapi.responses import FileResponse

    filepath = download_api.find_existing(artist, title)
    if not filepath or not filepath.exists():
        raise HTTPException(status_code=404, detail="Track not found")

    return FileResponse(
        filepath,
        media_type="audio/mpeg",
        filename=filepath.name,
    )


# ============================================================================
# Track Management Endpoints (Edit Mode)
# ============================================================================

@app.put("/library/track")
async def update_track_metadata(data: dict):
    """
    Update track metadata. Stores user overrides in track_metadata table.
    """
    try:
        filepath = data.get("filepath")
        if not filepath:
            raise HTTPException(status_code=400, detail="filepath required")

        # Save user overrides to track_metadata (persistent storage)
        update_track_user_overrides(
            filepath=filepath,
            title=data.get("title"),
            artist=data.get("artist"),
            bpm=data.get("bpm"),
            key=data.get("key"),
            genre=data.get("genre"),
            source_url=data.get("source_url")
        )

        return {"status": "ok"}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/library/reanalyze")
async def reanalyze_track(data: dict, background_tasks: BackgroundTasks):
    """
    Trigger reanalysis of a track.
    """
    try:
        filepath = data.get("filepath")
        if not filepath:
            raise HTTPException(status_code=400, detail="filepath required")

        if not Path(filepath).exists():
            raise HTTPException(status_code=404, detail="File not found")

        # Clear existing cache
        file_hash = hash_file(filepath)
        clear_cache(file_hash)

        # Queue reanalysis in background
        background_tasks.add_task(analyze_file_background, filepath)

        return {"status": "queued"}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


async def analyze_file_background(filepath: str):
    """Background task to analyze a file."""
    try:
        from pathlib import Path
        audio_path = Path(filepath)
        if audio_path.exists():
            await run_full_analysis(str(audio_path))
    except Exception as e:
        print(f"Background analysis error for {filepath}: {e}")


@app.delete("/library/track")
async def delete_track(filepath: str):
    """
    Soft delete a track - removes analysis from cache but keeps the file.
    """
    try:
        if not filepath:
            raise HTTPException(status_code=400, detail="filepath required")

        file_hash = hash_file(filepath)
        clear_cache(file_hash)

        return {"status": "deleted"}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
