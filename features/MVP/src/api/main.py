"""FastAPI app for DJ transition analysis."""

import os
os.environ['NUMBA_CACHE_DIR'] = '/tmp/numba_cache'

import json
import sys
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Add parent to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))
from db.models import Track, get_session, init_db
from api.schemas import TrackOut, CompareRequest, CompareResult, ExplainRequest
from api.camelot import get_camelot_distance, are_keys_compatible
from scripts.analyze import analyze_track
from scripts.download import download_song, SONGS_DIR
from scripts.analyze_structure import analyze_structure

app = FastAPI(title="Next-Up DJ API", version="0.1.0")

# CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    init_db()


@app.get("/tracks", response_model=list[TrackOut])
def list_tracks():
    """List all analyzed tracks."""
    session = get_session()
    tracks = session.query(Track).all()
    session.close()
    return tracks


@app.get("/tracks/{track_id}", response_model=TrackOut)
def get_track(track_id: int):
    """Get a single track by ID."""
    session = get_session()
    track = session.query(Track).filter_by(id=track_id).first()
    session.close()
    if not track:
        raise HTTPException(status_code=404, detail="Track not found")
    return track


@app.post("/compare", response_model=CompareResult)
def compare_tracks(req: CompareRequest):
    """Compare two tracks for transition compatibility."""
    session = get_session()
    track_a = session.query(Track).filter_by(id=req.track_a_id).first()
    track_b = session.query(Track).filter_by(id=req.track_b_id).first()
    session.close()

    if not track_a or not track_b:
        raise HTTPException(status_code=404, detail="Track not found")

    bpm_diff = abs((track_a.bpm or 0) - (track_b.bpm or 0))
    camelot_dist = get_camelot_distance(track_a.camelot, track_b.camelot)
    key_compat = are_keys_compatible(track_a.camelot, track_b.camelot)

    return CompareResult(
        track_a=track_a,
        track_b=track_b,
        bpm_diff=bpm_diff,
        key_compatible=key_compat,
        camelot_distance=camelot_dist,
        explanation=None,  # LLM explanation added later
    )


@app.post("/explain")
def explain_transition(req: ExplainRequest):
    """Get LLM explanation for a transition."""
    session = get_session()
    track_a = session.query(Track).filter_by(id=req.track_a_id).first()
    track_b = session.query(Track).filter_by(id=req.track_b_id).first()
    session.close()

    if not track_a or not track_b:
        raise HTTPException(status_code=404, detail="Track not found")

    # TODO: Add Groq LLM call here
    explanation = f"Transition from '{track_a.title}' to '{track_b.title}': "

    bpm_diff = abs((track_a.bpm or 0) - (track_b.bpm or 0))
    camelot_dist = get_camelot_distance(track_a.camelot, track_b.camelot)

    if bpm_diff <= 3:
        explanation += "BPM is well matched. "
    elif bpm_diff <= 8:
        explanation += f"BPM difference of {bpm_diff:.1f} is manageable. "
    else:
        explanation += f"BPM difference of {bpm_diff:.1f} is significant - consider pitch adjustment. "

    if camelot_dist is not None and camelot_dist <= 1:
        explanation += "Keys are harmonically compatible (Camelot neighbors)."
    elif camelot_dist is not None:
        explanation += f"Keys are {camelot_dist} steps apart on Camelot wheel."

    return {"explanation": explanation}


# Scan state for progress tracking
scan_status = {"running": False, "total": 0, "completed": 0, "current": "", "errors": []}


class ScanRequest(BaseModel):
    folder_path: str
    extensions: list[str] = [".mp3", ".wav", ".flac", ".m4a", ".aac"]


@app.post("/scan")
def start_scan(req: ScanRequest, background_tasks: BackgroundTasks):
    """Scan a folder for audio files and analyze them."""
    folder = Path(req.folder_path)

    if not folder.exists():
        raise HTTPException(status_code=400, detail=f"Folder not found: {req.folder_path}")

    if not folder.is_dir():
        raise HTTPException(status_code=400, detail=f"Not a directory: {req.folder_path}")

    if scan_status["running"]:
        raise HTTPException(status_code=409, detail="Scan already in progress")

    # Find all audio files
    audio_files = []
    for ext in req.extensions:
        audio_files.extend(folder.rglob(f"*{ext}"))

    if not audio_files:
        raise HTTPException(status_code=400, detail="No audio files found in folder")

    # Start background scan
    background_tasks.add_task(run_scan, audio_files, str(folder))

    return {
        "message": f"Scan started for {len(audio_files)} files",
        "total": len(audio_files)
    }


def run_scan(audio_files: list[Path], source_folder: str):
    """Background task to analyze audio files."""
    global scan_status
    scan_status = {"running": True, "total": len(audio_files), "completed": 0, "current": "", "errors": []}

    session = get_session()

    for filepath in audio_files:
        scan_status["current"] = filepath.name

        # Skip if already in database
        existing = session.query(Track).filter_by(filepath=str(filepath)).first()
        if existing:
            scan_status["completed"] += 1
            continue

        try:
            analysis = analyze_track(filepath)

            # Parse artist - title from filename
            name = filepath.stem
            if " - " in name:
                parts = name.split(" - ", 1)
                artist, title = parts[0].strip(), parts[1].strip()
            else:
                artist, title = "Unknown", name

            track = Track(
                filepath=str(filepath),
                filename=filepath.name,
                title=title,
                artist=artist,
                bpm=analysis["bpm"],
                key=analysis["key"],
                camelot=analysis["camelot"],
                energy=analysis["energy"],
                duration=analysis["duration"],
                source_folder=source_folder,
            )

            session.add(track)
            session.commit()

        except Exception as e:
            scan_status["errors"].append({"file": filepath.name, "error": str(e)})

        scan_status["completed"] += 1

    session.close()
    scan_status["running"] = False
    scan_status["current"] = ""


@app.get("/scan/status")
def get_scan_status():
    """Get current scan progress."""
    return scan_status


@app.delete("/scan")
def cancel_scan():
    """Cancel running scan (note: current file will finish)."""
    global scan_status
    if scan_status["running"]:
        scan_status["running"] = False
        return {"message": "Scan cancelled"}
    return {"message": "No scan running"}


# Add by URL state
add_status = {"running": False, "stage": "", "error": None}


class AddRequest(BaseModel):
    url: str


@app.post("/add", response_model=TrackOut)
def add_track_by_url(req: AddRequest, background_tasks: BackgroundTasks):
    """Download and analyze a track from YouTube URL."""
    global add_status

    if add_status["running"]:
        raise HTTPException(status_code=409, detail="Already adding a track")

    add_status = {"running": True, "stage": "downloading", "error": None}

    try:
        # Download
        add_status["stage"] = "downloading"
        success = download_song(req.url, SONGS_DIR)

        if not success:
            add_status["running"] = False
            add_status["error"] = "Download failed"
            raise HTTPException(status_code=400, detail="Failed to download from URL")

        # Find the newly downloaded file (most recent mp3)
        mp3_files = sorted(SONGS_DIR.glob("*.mp3"), key=lambda f: f.stat().st_mtime, reverse=True)
        if not mp3_files:
            add_status["running"] = False
            add_status["error"] = "No MP3 found after download"
            raise HTTPException(status_code=500, detail="Download succeeded but no MP3 found")

        filepath = mp3_files[0]

        # Check if already in DB
        session = get_session()
        existing = session.query(Track).filter_by(filepath=str(filepath)).first()
        if existing:
            session.close()
            add_status["running"] = False
            return existing

        # Analyze
        add_status["stage"] = "analyzing"
        analysis = analyze_track(filepath)

        # Structure analysis
        add_status["stage"] = "detecting structure"
        segments = analyze_structure(filepath)

        # Parse artist/title from filename
        name = filepath.stem
        if " - " in name:
            parts = name.split(" - ", 1)
            artist, title = parts[0].strip(), parts[1].strip()
        else:
            artist, title = "Unknown", name

        track = Track(
            filepath=str(filepath),
            filename=filepath.name,
            title=title,
            artist=artist,
            bpm=analysis["bpm"],
            key=analysis["key"],
            camelot=analysis["camelot"],
            energy=analysis["energy"],
            duration=analysis["duration"],
            peaks=json.dumps(analysis["peaks"]),
            structure=json.dumps(segments) if segments else None,
            source_folder=str(SONGS_DIR),
        )

        session.add(track)
        session.commit()
        session.refresh(track)
        session.close()

        add_status["running"] = False
        add_status["stage"] = "complete"
        return track

    except HTTPException:
        raise
    except Exception as e:
        add_status["running"] = False
        add_status["error"] = str(e)
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")


@app.get("/add/status")
def get_add_status():
    """Get current add-by-URL progress."""
    return add_status
