# Feature: Spotify-First DJ Analysis App

## Status
| Field | Value |
|-------|-------|
| Phase | implementation |
| Branch | spotify-app |
| Last session | 2026-01-21 |
| Blocking | none |
| Next action | Create React frontend (Import + Compare tabs) |

---

## Plan

### Goal
Spotify-integrated DJ tool that imports playlists, analyzes tracks (via YouTube download + librosa since Spotify deprecated audio features), and enables track comparison with compatibility scoring. Replaces Spotify's deprecated audio analysis API with our own pipeline.

### Phase 1 Scope (Current)

**1. Auth** ✅
- [x] Spotify OAuth login
- [x] Premium check (required for playback)
- [x] Token refresh handling
- [x] Simple user storage (shared analysis pool)

**2. Import** ✅
- [x] Fetch user's playlists
- [x] Import tracks from selected playlist
- [x] Check DB: skip already-analyzed tracks
- [x] Queue new tracks for analysis

**3. YouTube Matching** ✅
- [x] Search: `{artist} - {title} official audio`
- [x] Score results by: duration match, title keywords, channel
- [x] Penalties: "remix", "cover", "live", "slowed" (unless original has these)
- [x] Bonuses: "official", "vevo", artist channel
- [x] Confidence levels: high (≥60), low (35-60), failed (<35)
- [x] Real-time status updates via SSE

**4. Analysis Pipeline** ✅
- [x] Download via yt-dlp (4 sec delay between downloads)
- [x] Store as `songs/{spotify_id}.mp3`
- [x] Librosa analysis:
  - BPM
  - Key + Camelot
  - Energy (RMS)
  - Peaks (500 points for waveform)
  - Structure segments (intro/verse/chorus/outro)
- [x] Fetch genre from Spotify artist API → store as `genre_artist`
- [x] Skip & flag failures
- [x] SSE progress updates ("Searching...", "Matched!", "Analyzing...")

**5. Browse (Import Tab)** ✅
- [x] Show analyzed track count
- [x] Filter by artist
- [ ] Filter by genre (from Spotify artist)
- [x] Search within analyzed library
- [x] Track list with mini waveforms
- [x] Playlist grid with cover art
- [x] Search/sort playlists (name, tracks, owner)
- [x] Refresh playlists button

**6. Compare Tab**
- [ ] Click track → fills Slot 1, click another → Slot 2
- [ ] Each slot: waveform, BPM, key, genre, energy
- [ ] X button to clear slot
- [ ] Comparison stats between tracks:
  - BPM ratio (e.g., "102%")
  - Camelot analysis (e.g., "8A → 9B")
  - Compatibility colors (green/yellow/red)
  - Energy arrow (up/down/neutral)
- [ ] "Compatible tracks" suggestions below

**7. Playback**
- [ ] Spotify Web Playback SDK integration
- [ ] Click waveform to seek (snap to structure timestamps)
- [ ] Playhead syncs with Spotify position

**8. Mix Tab (Placeholder)**
- [ ] UI placeholder for future auto-sequencing
- [ ] "Coming soon" message

### Out of Scope (Phase 1)
- Auto-set sequencing algorithm
- Playlist export to Spotify
- Actual audio mixing/crossfading
- Non-Spotify track import (URL import - noted for future)
- ML-based genre detection
- Mood/valence analysis

### Out of Scope (Later Phases)
- Full auto-mix generation
- Export mixed MP3s
- SAM audio / advanced stem separation
- Multi-user scaling (250k+ users)

---

## Tech Stack

| Layer | Tech |
|-------|------|
| Auth | Spotify OAuth (Authorization Code Flow) |
| Playback | Spotify Web Playback SDK |
| YouTube Matching | yt-dlp + YouTube search |
| Analysis | librosa, pydub |
| Database | SQLite |
| Backend | Python (FastAPI) |
| Frontend | React |
| Progress Updates | Server-Sent Events (SSE) |

---

## Database Schema

```sql
-- Shared across all users (analysis is expensive)
CREATE TABLE tracks (
    spotify_id TEXT PRIMARY KEY,
    spotify_name TEXT,
    spotify_artist TEXT,
    spotify_artist_id TEXT,
    spotify_duration_ms INTEGER,

    -- YouTube matching
    youtube_id TEXT,
    youtube_match_confidence TEXT,  -- "high", "low", "failed"
    duration_match BOOLEAN,         -- Spotify vs YouTube within 5%

    -- Local file
    local_path TEXT,                -- songs/{spotify_id}.mp3

    -- Analysis (from librosa)
    bpm REAL,
    key TEXT,                       -- "F minor"
    camelot TEXT,                   -- "4A"
    energy REAL,                    -- 0-1 (RMS)
    duration REAL,                  -- seconds
    peaks TEXT,                     -- JSON array (500 floats)
    structure TEXT,                 -- JSON [{label, start, end}, ...]

    -- Genre (from Spotify artist API)
    genre_artist TEXT,              -- JSON array from artist

    -- Metadata
    analyzed_at TIMESTAMP,
    analysis_status TEXT            -- "pending", "analyzing", "complete", "failed"
);

CREATE TABLE users (
    spotify_id TEXT PRIMARY KEY,
    display_name TEXT,
    access_token TEXT,              -- encrypted
    refresh_token TEXT,             -- encrypted
    token_expires_at TIMESTAMP,
    is_premium BOOLEAN
);

CREATE TABLE artists (
    spotify_id TEXT PRIMARY KEY,
    name TEXT,
    genres TEXT,                    -- JSON array, cached from Spotify
    fetched_at TIMESTAMP
);
```

---

## Compatibility Thresholds

Based on DJ practice (5% rule for beatmatching):

### BPM
| Level | Range | Meaning | Example @128 BPM |
|-------|-------|---------|------------------|
| Green | ±5% | Easy, clean mix | 122-134 |
| Yellow | ±5-10% | Needs keylock, minor artifacts | 115-141 |
| Red | >10% | Don't beatmatch | <115 or >141 |

### Camelot (Key)
| Level | Distance | Meaning |
|-------|----------|---------|
| Green | Same or ±1 | Harmonic, sounds great |
| Yellow | ±2 | Workable with tension |
| Red | >2 | Key clash, avoid |

### Energy
| Level | Delta | Meaning |
|-------|-------|---------|
| Green | ±0.2 | Smooth flow |
| Yellow | ±0.2-0.4 | Noticeable shift |
| Red | >0.4 | Jarring jump |

---

## YouTube Matching Algorithm

```python
def score_youtube_result(result, spotify_track):
    score = 0
    title = result.title.lower()
    spotify_title = spotify_track.name.lower()

    # Duration match (most important)
    duration_diff_pct = abs(result.duration - spotify_track.duration_ms/1000) / (spotify_track.duration_ms/1000)
    if duration_diff_pct < 0.03:      # Within 3%
        score += 50
    elif duration_diff_pct < 0.10:    # Within 10%
        score += 30
    elif duration_diff_pct < 0.20:    # Within 20%
        score += 10
    else:
        score -= 50                    # Probably wrong version

    # Title signals (bonuses)
    if "official" in title: score += 20
    if "audio" in title or "music video" in title: score += 10
    if "vevo" in result.channel.lower(): score += 15
    if spotify_track.artist.lower() in result.channel.lower(): score += 10

    # Title signals (penalties)
    if "remix" in title and "remix" not in spotify_title: score -= 40
    if "cover" in title: score -= 50
    if "live" in title and "live" not in spotify_title: score -= 30
    if "slowed" in title or "reverb" in title: score -= 50
    if "sped up" in title: score -= 50

    return score

# Confidence thresholds
# >= 40: high confidence
# 20-40: low confidence, flag for review
# < 20: failed, skip
```

---

## UI Tabs

### Tab 1: Import
- Playlist selector dropdown
- "Import" button
- Progress: "45/120 analyzed, 30 in queue, 5 failed"
- Filter: by artist, by genre
- Search bar (analyzed library only)
- Track list with mini waveforms

### Tab 2: Compare
- Two track slots (expandable to 4 later)
- Full waveform per slot (click to seek, snaps to structure)
- Stats per track: BPM, key (Camelot), genre, energy bar
- Comparison panel:
  - BPM: "102%" with green/yellow/red indicator
  - Key: "8A → 9B" with compatibility color
  - Energy: arrow (↑/↓/→) with color
- "Compatible tracks" suggestions below

### Tab 3: Mix (Placeholder)
- "Auto-mix coming soon"
- Teaser of what it will do

---

## Future Considerations (Not Phase 1)

1. **Non-Spotify tracks** - URL import for tracks not on Spotify. Challenge: no spotify_id, need alternate key.

2. **ML genre detection** - Train on GTZAN or use musicnn for per-track genre (vs artist genre).

3. **SAM audio / stems** - Separate vocals/drums/bass for better mixing.

4. **Auto-sequencing algorithm** - Graph-based optimal path finding with BPM/key/energy constraints.

5. **Mix export** - Web Audio API mixing → MP3 export → Spotify Local Files.

---

## Progress

### 2026-01-21 (Session 2)
- Built complete backend:
  - `src/auth/spotify.py` - OAuth with all required scopes
  - `src/db/models.py` - Track, User, Artist models
  - `src/youtube/search.py` - YouTube search + download with confidence scoring
  - `src/analysis/analyze.py` - Librosa analysis (BPM, key, energy, peaks, structure)
  - `src/api/main.py` - FastAPI with auth, playlists, tracks, import queue, SSE
- Import pipeline: POST /import/tracks → SSE updates → DB storage
- Built React frontend (Vite + TypeScript):
  - `App.tsx` - Main app with Spotify auth flow, tab navigation
  - `ImportTab.tsx` - Playlist import, analysis progress, library browser
  - `CompareTab.tsx` - Two-slot comparison with compatibility scoring
  - `Waveform.tsx` - Canvas waveform with structure, hover tooltip, click-to-seek
  - Full CSS styling with dark theme
- Build passes (TypeScript + Vite)

### 2026-01-21 (Session 1)
- Completed planning session
- Defined Phase 1 scope (auth → import → match → analyze → browse → compare)
- Researched Spotify API deprecations (audio features killed Nov 2024)
- Confirmed need for YouTube download + librosa pipeline
- Established compatibility thresholds based on DJ practice
- Designed database schema with shared analysis pool
- Decided: SSE for progress, 3-6 sec yt-dlp delays, genre from Spotify artist API

---

## Decisions

1. **Shared analysis pool** - All users share analyzed tracks. Analysis is expensive, no need to duplicate.

2. **Spotify ID as primary key** - Track identity tied to Spotify. YouTube match is secondary.

3. **Flat file storage** - `songs/{spotify_id}.mp3`. No artist folders. DB is source of truth.

4. **Genre from Spotify artist** - Field named `genre_artist` to distinguish from future ML genre.

5. **SSE over WebSocket** - One-way progress updates, simpler than WebSocket.

6. **Sequential downloads** - 3-6 sec random delay. No parallel to avoid YouTube throttling.

7. **5% BPM rule** - Green ≤5%, Yellow 5-10%, Red >10%. Based on DJ beatmatching standards.

8. **Click-to-seek waveform** - Snaps to structure timestamps (intro, verse, chorus boundaries).

---

## Notes

- Spotify deprecated audio features API Nov 2024. Only apps with pre-existing extended quota access still have it.
- yt-dlp best practices: `--sleep-interval 3 --max-sleep-interval 6` for human-like behavior.
- Librosa provides: BPM, key (chroma), energy (RMS), structure (agglomerative segmentation).
- Could add later: spectral centroid (brightness), onset rate (busyness), beat strength (danceability proxy).
- Spotify Web Playback SDK requires Premium. Block non-Premium users or offer browse-only mode.
