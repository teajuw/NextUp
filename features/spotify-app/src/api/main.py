"""FastAPI app for Spotify DJ tool."""

import os
import sys
import json
import asyncio
from pathlib import Path
from datetime import datetime
from typing import Optional

from fastapi import FastAPI, HTTPException, Request, Depends, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, StreamingResponse
from pydantic import BaseModel

# Add parent to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

from db.models import init_db, get_session, User, Track, Artist
from auth.spotify import SpotifyAuth, get_token_expiry, is_token_expired
from youtube.search import search_and_download
from analysis.analyze import analyze_track

# Load environment variables
from dotenv import load_dotenv
load_dotenv()

# Spotify credentials from environment
SPOTIFY_CLIENT_ID = os.getenv("SPOTIFY_CLIENT_ID")
SPOTIFY_CLIENT_SECRET = os.getenv("SPOTIFY_CLIENT_SECRET")
SPOTIFY_REDIRECT_URI = os.getenv("SPOTIFY_REDIRECT_URI", "http://localhost:8000/callback")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

# Validate required env vars
if not SPOTIFY_CLIENT_ID or not SPOTIFY_CLIENT_SECRET:
    print("WARNING: SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET must be set!")

# Initialize Spotify auth
spotify_auth = SpotifyAuth(
    client_id=SPOTIFY_CLIENT_ID or "",
    client_secret=SPOTIFY_CLIENT_SECRET or "",
    redirect_uri=SPOTIFY_REDIRECT_URI,
)

app = FastAPI(title="Spotify DJ API", version="0.1.0")

# CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    """Initialize database and start background workers."""
    init_db()
    print("Database initialized")
    # Start import queue worker
    asyncio.create_task(process_import_queue())
    print("Import worker started")


# ============== Auth Endpoints ==============

@app.get("/login")
async def login():
    """Redirect to Spotify login."""
    if not SPOTIFY_CLIENT_ID:
        raise HTTPException(status_code=500, detail="Spotify credentials not configured")
    auth_url = spotify_auth.get_auth_url()
    return RedirectResponse(url=auth_url)


@app.get("/callback")
async def callback(code: str = None, error: str = None):
    """Handle Spotify OAuth callback."""
    if error:
        return RedirectResponse(url=f"{FRONTEND_URL}?error={error}")

    if not code:
        return RedirectResponse(url=f"{FRONTEND_URL}?error=no_code")

    try:
        # Exchange code for tokens
        token_data = await spotify_auth.exchange_code(code)
        access_token = token_data["access_token"]
        refresh_token = token_data["refresh_token"]
        expires_at = get_token_expiry(token_data["expires_in"])

        # Get user profile
        user_data = await spotify_auth.get_current_user(access_token)

        # Check Premium status
        is_premium = user_data.get("product") == "premium"

        # Save/update user in database
        session = get_session()
        user = session.query(User).filter_by(spotify_id=user_data["id"]).first()

        if user:
            user.access_token = access_token
            user.refresh_token = refresh_token
            user.token_expires_at = expires_at
            user.is_premium = is_premium
            user.last_login = datetime.utcnow()
        else:
            user = User(
                spotify_id=user_data["id"],
                display_name=user_data.get("display_name"),
                email=user_data.get("email"),
                access_token=access_token,
                refresh_token=refresh_token,
                token_expires_at=expires_at,
                is_premium=is_premium,
                last_login=datetime.utcnow(),
            )
            session.add(user)

        session.commit()
        session.close()

        # Redirect to frontend with user ID
        return RedirectResponse(
            url=f"{FRONTEND_URL}?user_id={user_data['id']}&is_premium={is_premium}"
        )

    except Exception as e:
        print(f"Auth error: {e}")
        return RedirectResponse(url=f"{FRONTEND_URL}?error=auth_failed")


@app.get("/me")
async def get_current_user(user_id: str):
    """Get current user info."""
    session = get_session()
    user = session.query(User).filter_by(spotify_id=user_id).first()
    session.close()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {
        "spotify_id": user.spotify_id,
        "display_name": user.display_name,
        "is_premium": user.is_premium,
    }


async def get_valid_token(user_id: str) -> str:
    """Get valid access token, refreshing if needed."""
    session = get_session()
    user = session.query(User).filter_by(spotify_id=user_id).first()

    if not user:
        session.close()
        raise HTTPException(status_code=404, detail="User not found")

    # Check if token needs refresh
    if is_token_expired(user.token_expires_at):
        try:
            token_data = await spotify_auth.refresh_token(user.refresh_token)
            user.access_token = token_data["access_token"]
            user.token_expires_at = get_token_expiry(token_data["expires_in"])
            if "refresh_token" in token_data:
                user.refresh_token = token_data["refresh_token"]
            session.commit()
        except Exception as e:
            session.close()
            raise HTTPException(status_code=401, detail="Token refresh failed")

    access_token = user.access_token
    session.close()
    return access_token


# ============== Playlist Endpoints ==============

@app.get("/playlists")
async def get_playlists(user_id: str):
    """Get user's playlists."""
    access_token = await get_valid_token(user_id)
    playlists = await spotify_auth.get_user_playlists(access_token)

    return [
        {
            "id": p["id"],
            "name": p["name"],
            "track_count": p["tracks"]["total"],
            "image": p["images"][0]["url"] if p["images"] else None,
            "owner": p["owner"]["display_name"],
        }
        for p in playlists
    ]


@app.get("/playlists/{playlist_id}/tracks")
async def get_playlist_tracks(playlist_id: str, user_id: str):
    """Get tracks from a playlist."""
    access_token = await get_valid_token(user_id)

    if playlist_id == "liked":
        items = await spotify_auth.get_liked_songs(access_token)
    else:
        items = await spotify_auth.get_playlist_tracks(access_token, playlist_id)

    tracks = []
    for item in items:
        track = item.get("track")
        if track and track.get("id"):  # Skip local files
            tracks.append({
                "spotify_id": track["id"],
                "name": track["name"],
                "artist": ", ".join(a["name"] for a in track["artists"]),
                "artist_id": track["artists"][0]["id"] if track["artists"] else None,
                "album": track["album"]["name"],
                "album_art": track["album"]["images"][0]["url"] if track["album"]["images"] else None,
                "duration_ms": track["duration_ms"],
            })

    return tracks


@app.get("/search")
async def search_tracks(q: str, user_id: str, limit: int = 20):
    """Search for tracks on Spotify."""
    if not q or len(q) < 2:
        return []

    access_token = await get_valid_token(user_id)
    results = await spotify_auth.search_tracks(access_token, q, limit)

    return [
        {
            "spotify_id": track["id"],
            "name": track["name"],
            "artist": ", ".join(a["name"] for a in track["artists"]),
            "artist_id": track["artists"][0]["id"] if track["artists"] else None,
            "album": track["album"]["name"],
            "album_art": track["album"]["images"][0]["url"] if track["album"]["images"] else None,
            "duration_ms": track["duration_ms"],
        }
        for track in results
        if track and track.get("id")
    ]


# ============== Track Endpoints ==============

@app.get("/tracks")
async def get_analyzed_tracks():
    """Get all analyzed tracks."""
    session = get_session()
    tracks = session.query(Track).filter_by(analysis_status="complete").all()
    session.close()

    return [
        {
            "spotify_id": t.spotify_id,
            "name": t.spotify_name,
            "artist": t.spotify_artist,
            "album": t.spotify_album,
            "album_art": t.spotify_album_art,
            "bpm": t.bpm,
            "key": t.key,
            "camelot": t.camelot,
            "energy": t.energy,
            "duration": t.duration,
            "peaks": t.peaks,
            "structure": t.structure,
            "genre": t.genre_artist,
            "analysis_sources": t.analysis_sources,
        }
        for t in tracks
    ]


@app.get("/tracks/{spotify_id}")
async def get_track(spotify_id: str):
    """Get a single track by Spotify ID."""
    session = get_session()
    track = session.query(Track).filter_by(spotify_id=spotify_id).first()
    session.close()

    if not track:
        raise HTTPException(status_code=404, detail="Track not found")

    return {
        "spotify_id": track.spotify_id,
        "name": track.spotify_name,
        "artist": track.spotify_artist,
        "album": track.spotify_album,
        "album_art": track.spotify_album_art,
        "bpm": track.bpm,
        "key": track.key,
        "camelot": track.camelot,
        "energy": track.energy,
        "duration": track.duration,
        "peaks": track.peaks,
        "structure": track.structure,
        "genre": track.genre_artist,
        "analysis_sources": track.analysis_sources,
        "analysis_status": track.analysis_status,
    }


@app.post("/tracks/{spotify_id}/reanalyze")
async def reanalyze_track(spotify_id: str, user_id: str):
    """Re-analyze a track by resetting its status and re-queueing."""
    session = get_session()
    track = session.query(Track).filter_by(spotify_id=spotify_id).first()

    if not track:
        session.close()
        raise HTTPException(status_code=404, detail="Track not found")

    # Delete the existing audio file if present
    audio_path = Path("songs") / f"{spotify_id}.mp3"
    if audio_path.exists():
        audio_path.unlink()

    # Reset analysis status
    track.analysis_status = "pending"
    track.bpm = None
    track.key = None
    track.camelot = None
    track.energy = None
    track.peaks = None
    track.structure = None
    track.youtube_id = None
    session.commit()

    # Re-queue for import
    track_data = {
        "spotify_id": track.spotify_id,
        "name": track.spotify_name,
        "artist": track.spotify_artist,
        "artist_id": track.spotify_artist_id,
        "duration_ms": int(track.duration * 1000) if track.duration else None,
        "album": track.spotify_album,
        "album_art": track.spotify_album_art,
    }
    session.close()

    # Add to queue
    session_id = f"reanalyze_{spotify_id}_{int(datetime.utcnow().timestamp())}"
    import_progress[session_id] = []
    await import_queue.put((user_id, [track_data], session_id))

    return {"status": "queued", "session_id": session_id}


# ============== Stats Endpoint ==============

@app.get("/stats")
async def get_stats():
    """Get library stats."""
    session = get_session()
    total = session.query(Track).count()
    analyzed = session.query(Track).filter_by(analysis_status="complete").count()
    pending = session.query(Track).filter_by(analysis_status="pending").count()
    analyzing = session.query(Track).filter_by(analysis_status="analyzing").count()
    failed = session.query(Track).filter_by(analysis_status="failed").count()
    session.close()

    return {
        "total": total,
        "analyzed": analyzed,
        "pending": pending,
        "analyzing": analyzing,
        "failed": failed,
    }


# ============== Health Check ==============

@app.get("/health")
async def health():
    """Health check endpoint."""
    return {
        "status": "ok",
        "spotify_configured": bool(SPOTIFY_CLIENT_ID),
    }


# ============== Dev/Debug Endpoints ==============

@app.get("/dev/analysis-status")
async def analysis_status():
    """Show which analysis libraries are available."""
    status = {
        "bpm": {"library": "librosa", "status": "fallback"},
        "key": {"library": "librosa", "status": "fallback"},
        "structure": {"library": "librosa", "status": "fallback"},
        "energy": {"library": "librosa", "status": "active"},
        "peaks": {"library": "librosa", "status": "active"},
    }

    # Check madmom
    try:
        import madmom
        status["bpm"] = {
            "library": "madmom",
            "version": madmom.__version__,
            "status": "active",
            "method": "RNN beat tracking"
        }
    except ImportError:
        status["bpm"]["error"] = "madmom not installed"

    # Check essentia
    try:
        import essentia
        status["key"] = {
            "library": "essentia",
            "version": essentia.__version__,
            "status": "active",
            "method": "Krumhansl-Schmuckler"
        }
    except ImportError:
        status["key"]["error"] = "essentia not installed"

    # Check allin1
    try:
        import allin1
        status["structure"] = {
            "library": "allin1",
            "status": "active",
            "method": "Deep learning segmentation"
        }
    except ImportError as e:
        status["structure"]["error"] = str(e)

    return status


# ============== Import Queue ==============

# Global import queue and progress tracking
import_queue = asyncio.Queue()
import_progress = {}  # session_id -> {current_track, total, completed, status, events}
SONGS_DIR = Path(__file__).parent.parent.parent / "songs"


class ImportRequest(BaseModel):
    """Request to import tracks from a playlist."""
    user_id: str
    playlist_id: str
    track_ids: list[str]  # Spotify track IDs to import


async def process_import_queue():
    """Background worker that processes the import queue."""
    while True:
        try:
            job = await import_queue.get()
            session_id = job["session_id"]
            tracks = job["tracks"]
            user_id = job["user_id"]

            progress = import_progress.get(session_id, {})
            progress["status"] = "processing"
            progress["total"] = len(tracks)
            progress["completed"] = 0

            # Get access token for artist genre lookup
            access_token = await get_valid_token(user_id)

            for i, track_info in enumerate(tracks):
                spotify_id = track_info["spotify_id"]
                progress["current_track"] = track_info["name"]
                progress["current_index"] = i

                # Send SSE event
                event = {
                    "type": "track_start",
                    "track": track_info["name"],
                    "artist": track_info["artist"],
                    "index": i,
                    "total": len(tracks),
                }
                if "events" not in progress:
                    progress["events"] = []
                progress["events"].append(event)

                session = get_session()

                # Check if track already exists and is analyzed
                existing = session.query(Track).filter_by(spotify_id=spotify_id).first()
                if existing and existing.analysis_status == "complete":
                    progress["completed"] += 1
                    progress["events"].append({
                        "type": "track_complete",
                        "track": track_info["name"],
                        "status": "already_analyzed",
                    })
                    session.close()
                    continue

                # Create or update track record
                if not existing:
                    track = Track(
                        spotify_id=spotify_id,
                        spotify_name=track_info["name"],
                        spotify_artist=track_info["artist"],
                        spotify_artist_id=track_info.get("artist_id"),
                        spotify_duration_ms=track_info.get("duration_ms"),
                        spotify_album=track_info.get("album"),
                        spotify_album_art=track_info.get("album_art"),
                        analysis_status="analyzing",
                    )
                    session.add(track)
                else:
                    track = existing
                    track.analysis_status = "analyzing"

                session.commit()

                try:
                    # Step 1: Search and download from YouTube
                    progress["events"].append({
                        "type": "step",
                        "track": track_info["name"],
                        "step": "Searching YouTube",
                    })

                    yt_result = await search_and_download(
                        track_name=track_info["name"],
                        artist_name=track_info["artist"],
                        duration_ms=track_info.get("duration_ms", 0),
                        spotify_id=spotify_id,
                        songs_dir=SONGS_DIR,
                    )

                    if not yt_result["success"]:
                        track.analysis_status = "failed"
                        track.analysis_error = yt_result["error"]
                        track.youtube_match_confidence = yt_result["confidence"]
                        session.commit()
                        progress["events"].append({
                            "type": "track_complete",
                            "track": track_info["name"],
                            "status": "failed",
                            "error": yt_result["error"],
                        })
                        progress["completed"] += 1
                        session.close()
                        continue

                    track.youtube_id = yt_result["youtube_id"]
                    track.youtube_match_confidence = yt_result["confidence"]
                    track.local_path = yt_result["filepath"]
                    session.commit()

                    # Step 2: Analyze audio
                    progress["events"].append({
                        "type": "step",
                        "track": track_info["name"],
                        "step": "Analyzing audio",
                    })

                    filepath = Path(yt_result["filepath"])
                    analysis = await asyncio.to_thread(analyze_track, filepath)

                    # Update track with analysis results
                    track.bpm = analysis["bpm"]
                    track.key = analysis["key"]
                    track.camelot = analysis["camelot"]
                    track.energy = analysis["energy"]
                    track.duration = analysis["duration"]
                    track.peaks = json.dumps(analysis["peaks"])
                    track.structure = json.dumps(analysis["structure"])
                    track.analysis_sources = json.dumps(analysis.get("analysis_sources", {}))
                    track.analyzed_at = datetime.utcnow()
                    track.analysis_status = "complete"

                    # Step 3: Fetch artist genre (optional)
                    if track_info.get("artist_id"):
                        try:
                            artist_data = await spotify_auth.get_artist(
                                access_token, track_info["artist_id"]
                            )
                            track.genre_artist = json.dumps(artist_data.get("genres", []))
                        except Exception as e:
                            print(f"Failed to fetch artist genre: {e}")

                    session.commit()

                    progress["events"].append({
                        "type": "track_complete",
                        "track": track_info["name"],
                        "status": "complete",
                        "bpm": analysis["bpm"],
                        "key": analysis["camelot"],
                    })

                except Exception as e:
                    track.analysis_status = "failed"
                    track.analysis_error = str(e)
                    session.commit()
                    progress["events"].append({
                        "type": "track_complete",
                        "track": track_info["name"],
                        "status": "failed",
                        "error": str(e),
                    })

                progress["completed"] += 1
                session.close()

            # Mark job complete
            progress["status"] = "complete"
            progress["events"].append({"type": "complete"})

        except Exception as e:
            print(f"Import queue error: {e}")
            import traceback
            traceback.print_exc()

        import_queue.task_done()


@app.post("/import")
async def start_import(request: ImportRequest):
    """
    Queue tracks for import from Spotify.

    Returns a session_id to track progress via SSE.
    """
    import uuid
    session_id = str(uuid.uuid4())

    # Get track details from Spotify
    access_token = await get_valid_token(request.user_id)

    # Build track info list
    tracks = []
    for track_id in request.track_ids:
        # For now, we'll need the frontend to send full track info
        # This is a simplified version
        tracks.append({
            "spotify_id": track_id,
            "name": f"Track {track_id}",  # Will be provided by frontend
            "artist": "Unknown",
        })

    # Initialize progress tracking
    import_progress[session_id] = {
        "status": "queued",
        "total": len(tracks),
        "completed": 0,
        "events": [],
    }

    # Add to queue
    await import_queue.put({
        "session_id": session_id,
        "user_id": request.user_id,
        "tracks": tracks,
    })

    return {"session_id": session_id, "queued": len(tracks)}


class ImportTracksRequest(BaseModel):
    """Request with full track details."""
    user_id: str
    tracks: list[dict]  # Full track info from frontend


@app.post("/import/tracks")
async def import_tracks(request: ImportTracksRequest):
    """
    Queue tracks for import with full track details.

    Expected track format:
    {
        "spotify_id": "...",
        "name": "Track Name",
        "artist": "Artist Name",
        "artist_id": "...",
        "duration_ms": 180000,
        "album": "Album Name",
        "album_art": "https://..."
    }
    """
    import uuid
    session_id = str(uuid.uuid4())

    # Initialize progress tracking
    import_progress[session_id] = {
        "status": "queued",
        "total": len(request.tracks),
        "completed": 0,
        "events": [],
    }

    # Add to queue
    await import_queue.put({
        "session_id": session_id,
        "user_id": request.user_id,
        "tracks": request.tracks,
    })

    return {"session_id": session_id, "queued": len(request.tracks)}


@app.get("/import/{session_id}/stream")
async def import_stream(session_id: str):
    """
    SSE endpoint for import progress updates.

    Events:
    - track_start: Starting a new track
    - step: Processing step update
    - track_complete: Track finished (success or failure)
    - complete: All tracks finished
    """
    async def event_generator():
        last_event_index = 0

        while True:
            progress = import_progress.get(session_id)
            if not progress:
                yield f"data: {json.dumps({'type': 'error', 'message': 'Session not found'})}\n\n"
                break

            # Send any new events
            events = progress.get("events", [])
            while last_event_index < len(events):
                event = events[last_event_index]
                yield f"data: {json.dumps(event)}\n\n"
                last_event_index += 1

                # Stop streaming after complete event
                if event.get("type") == "complete":
                    return

            await asyncio.sleep(0.5)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )


@app.get("/import/{session_id}/status")
async def import_status(session_id: str):
    """Get current import status (non-streaming)."""
    progress = import_progress.get(session_id)
    if not progress:
        raise HTTPException(status_code=404, detail="Session not found")

    return {
        "status": progress.get("status"),
        "total": progress.get("total"),
        "completed": progress.get("completed"),
        "current_track": progress.get("current_track"),
    }
