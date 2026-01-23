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

from fastapi import FastAPI, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import tempfile
import shutil
import time
from pathlib import Path

from analyzers.bpm import detect_bpm
from analyzers.key import detect_key
from analyzers.structure import detect_structure
from cache import hash_file, get_cached, store_cached
from importers.spotify import SpotifyClient
from importers.youtube import find_best_match, download_audio

# Lazy imports for PANNs and stem energy (heavy dependencies)
_panns_available = None
_stem_energy_available = None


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


@app.get("/health")
async def health():
    panns_status = "available" if _check_panns() else "unavailable"
    return {
        "status": "ok",
        "chef": "cooking",
        "panns": panns_status
    }


# ============================================================================
# Spotify Import Models
# ============================================================================

class SpotifyTrack(BaseModel):
    """Track metadata from Spotify."""
    spotify_id: str
    name: str
    artist: str
    artists: list[str]
    album: str
    duration_ms: int
    cover_url: str | None
    release_date: str
    spotify_url: str


class SpotifyPlaylist(BaseModel):
    """Playlist metadata from Spotify."""
    id: str
    name: str
    description: str
    owner: str
    cover_url: str | None
    tracks: list[SpotifyTrack]
    total: int


class ImportResult(BaseModel):
    """Result of importing a track."""
    spotify_id: str
    name: str
    artist: str
    status: str  # "downloaded", "downloading", "failed", "cached"
    youtube_id: str | None = None
    confidence: str | None = None  # "high", "low"
    filepath: str | None = None
    error: str | None = None


# ============================================================================
# Import Endpoints
# ============================================================================

# Tracks directory for downloaded audio
TRACKS_DIR = Path(__file__).parent / "tracks"
TRACKS_DIR.mkdir(exist_ok=True)

# Spotify client (initialized lazily)
_spotify_client: SpotifyClient | None = None


def get_spotify() -> SpotifyClient:
    global _spotify_client
    if _spotify_client is None:
        from dotenv import load_dotenv
        load_dotenv()
        _spotify_client = SpotifyClient()
    return _spotify_client


@app.get("/import/search", response_model=list[SpotifyTrack])
async def search_spotify(q: str, limit: int = 10):
    """Search Spotify for tracks."""
    spotify = get_spotify()
    tracks = await spotify.search_tracks(q, limit=limit)
    return [SpotifyTrack(**t) for t in tracks]


@app.get("/import/track/{spotify_id}", response_model=SpotifyTrack)
async def get_spotify_track(spotify_id: str):
    """Get track metadata from Spotify."""
    spotify = get_spotify()
    track = await spotify.get_track(spotify_id)
    return SpotifyTrack(**track)


@app.get("/import/playlist/{playlist_id}", response_model=SpotifyPlaylist)
async def get_spotify_playlist(playlist_id: str):
    """Get playlist with all tracks from Spotify."""
    spotify = get_spotify()
    playlist = await spotify.get_playlist(playlist_id)
    return SpotifyPlaylist(
        id=playlist["id"],
        name=playlist["name"],
        description=playlist["description"],
        owner=playlist["owner"],
        cover_url=playlist["cover_url"],
        tracks=[SpotifyTrack(**t) for t in playlist["tracks"]],
        total=playlist["total"],
    )


@app.post("/import/download/{spotify_id}", response_model=ImportResult)
async def download_track(spotify_id: str):
    """
    Download a track from YouTube based on Spotify metadata.

    Flow: Spotify ID -> Get metadata -> Search YouTube -> Download best match
    """
    # Check if already downloaded
    filepath = TRACKS_DIR / f"{spotify_id}.mp3"
    if filepath.exists():
        return ImportResult(
            spotify_id=spotify_id,
            name="(cached)",
            artist="(cached)",
            status="cached",
            filepath=str(filepath),
        )

    # Get track metadata from Spotify
    spotify = get_spotify()
    try:
        track = await spotify.get_track(spotify_id)
    except Exception as e:
        return ImportResult(
            spotify_id=spotify_id,
            name="",
            artist="",
            status="failed",
            error=f"Spotify error: {e}",
        )

    # Find best YouTube match
    match = find_best_match(
        track_name=track["name"],
        artist_name=track["artist"],
        duration_ms=track["duration_ms"],
    )

    if not match:
        return ImportResult(
            spotify_id=spotify_id,
            name=track["name"],
            artist=track["artist"],
            status="failed",
            error="No YouTube match found",
        )

    if match["confidence"] == "failed":
        return ImportResult(
            spotify_id=spotify_id,
            name=track["name"],
            artist=track["artist"],
            status="failed",
            youtube_id=match["id"],
            confidence=match["confidence"],
            error=f"Match confidence too low (score: {match['score']})",
        )

    # Download audio
    success = download_audio(match["id"], filepath)

    if success:
        return ImportResult(
            spotify_id=spotify_id,
            name=track["name"],
            artist=track["artist"],
            status="downloaded",
            youtube_id=match["id"],
            confidence=match["confidence"],
            filepath=str(filepath),
        )
    else:
        return ImportResult(
            spotify_id=spotify_id,
            name=track["name"],
            artist=track["artist"],
            status="failed",
            youtube_id=match["id"],
            confidence=match["confidence"],
            error="Download failed",
        )


@app.get("/tracks")
async def list_tracks():
    """List all downloaded tracks."""
    tracks = []
    for filepath in TRACKS_DIR.glob("*.mp3"):
        tracks.append({
            "spotify_id": filepath.stem,
            "filepath": str(filepath),
            "size_mb": round(filepath.stat().st_size / (1024 * 1024), 2),
        })
    return {"tracks": tracks, "total": len(tracks)}


@app.get("/tracks/{spotify_id}/audio")
async def serve_audio(spotify_id: str):
    """Serve audio file for playback."""
    from fastapi.responses import FileResponse

    filepath = TRACKS_DIR / f"{spotify_id}.mp3"
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="Track not found")

    return FileResponse(
        filepath,
        media_type="audio/mpeg",
        filename=f"{spotify_id}.mp3",
    )
