# Feature: MVP

## Status
| Field | Value |
|-------|-------|
| Phase | Phase 1 - Data Collection |
| Branch | MVP |
| Last session | 2026-01-18 |
| Blocking | none |
| Next action | Create songs.txt with 25 tracks, run download |

---

## Plan

### Goal
Full-stack proof of concept: download songs, analyze with librosa, store in DB, display stats + waveforms, and use LLM to explain transitions.

### Tech Stack
| Layer | Tech |
|-------|------|
| Song download | yt-dlp |
| Audio analysis | librosa, allin1 |
| Database | SQLite |
| Backend | Python (FastAPI) |
| LLM | Groq (free tier) |
| Frontend | React + wavesurfer.js |
| Graphing | wavesurfer.js (waveforms), custom (Camelot wheel) |

---

## Phases

### Phase 1: Data Collection
- [ ] Find top 25 club/EDM songs (curate list)
- [ ] Create yt-dlp download script
- [ ] Download 25 songs to local storage

### Phase 2: Analysis Pipeline
- [ ] Create SQLite schema for track data
- [ ] Create librosa analysis script (BPM, key, energy, tempo)
- [ ] Add allin1 structure detection (intro/verse/chorus/outro)
- [ ] Add Camelot key conversion
- [ ] Run analysis on all 25 songs, populate DB

### Phase 3: Backend API
- [ ] FastAPI setup
- [ ] GET /tracks - list all tracks with stats
- [ ] GET /tracks/{id} - single track details
- [ ] GET /tracks/{id}/waveform - waveform data
- [ ] POST /compare - compare two tracks, get compatibility
- [ ] POST /explain - Groq LLM explains transition

### Phase 4: Frontend
- [ ] React app setup
- [ ] Track list view (display BPM, key, energy, etc.)
- [ ] Single track view with wavesurfer.js waveform
- [ ] Two-track comparison view
- [ ] LLM explanation display

### Phase 5: Camelot Visualization (Optional)
- [ ] Camelot wheel component
- [ ] Highlight compatible keys
- [ ] Show current track position on wheel

### Phase 6: Demo & Presentation
- [ ] Pipeline diagram (visual flowchart: song → analysis → DB → API → UI)
- [ ] Architecture diagram (tech stack visualization)
- [ ] Demo script (what to show, in what order)
- [ ] "How it works" walkthrough for non-technical audience
- [ ] Before/after comparison (manual DJ research vs. our tool)
- [ ] Screen recording or live demo prep
- [ ] One-pager summary (problem, solution, tech, future vision)

---

## Scope

### In Scope (MVP)
- 25 songs, downloaded locally
- BPM, key (Camelot), energy, structure analysis
- SQLite storage
- React frontend with waveforms
- Groq LLM for transition explanations
- Track stats display

### Out of Scope (Later)
- Stem separation
- Actual audio playback/mixing
- More than 25 songs
- User uploads
- Real-time analysis
- Authentication

---

## File Structure (Planned)

```
features/MVP/
├── CLAUDE.md
├── MEMORY.md
├── scratch.md
├── src/
│   ├── scripts/
│   │   ├── download.py       # yt-dlp wrapper
│   │   ├── analyze.py        # librosa + allin1 analysis
│   │   └── populate_db.py    # run analysis, save to DB
│   ├── api/
│   │   ├── main.py           # FastAPI app
│   │   ├── routes/
│   │   └── schemas.py        # Pydantic models
│   ├── db/
│   │   ├── database.py       # SQLite connection
│   │   ├── models.py         # SQLAlchemy models
│   │   └── tracks.db         # SQLite file
│   └── llm/
│       └── groq_client.py    # Groq API wrapper
├── frontend/
│   ├── package.json
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/
│   │   │   ├── TrackList.jsx
│   │   │   ├── WaveformView.jsx
│   │   │   ├── CompareView.jsx
│   │   │   └── CamelotWheel.jsx
│   │   └── api/
│   └── public/
├── songs/                     # Downloaded MP3s (gitignored)
└── requirements.txt
```

---

## Database Schema (Planned)

```sql
CREATE TABLE tracks (
    id INTEGER PRIMARY KEY,
    filename TEXT NOT NULL,
    title TEXT,
    artist TEXT,
    bpm REAL,
    key TEXT,              -- e.g., "8A"
    energy REAL,           -- 0.0 to 1.0
    duration REAL,         -- seconds
    structure JSON,        -- [{label: "intro", start: 0, end: 32}, ...]
    waveform_data BLOB,    -- or separate file
    analyzed_at TIMESTAMP
);
```

---

## Progress

### 2026-01-18
- Created download.py script (yt-dlp wrapper)
- Created .gitignore (songs/, pycache, .db, .env)
- Created requirements.txt with all MVP dependencies
- Found playlist: "100 Most Iconic EDM Songs" (Spotify)
- Next: create songs.txt and download first 25

### 2026-01-17
- Completed initial research phase (see RESEARCH.md)
- Defined project scope: DJ education tool, not auto-DJ
- Designed documentation/tracking system
- Chose tech stack: yt-dlp, librosa, SQLite, FastAPI, React, Groq
- Decided on 25 songs for proof of concept

---

## Decisions

1. **25 songs for MVP** - Enough variety, fast to download/analyze
2. **Groq over Claude** - Free tier for MVP
3. **React + wavesurfer.js** - Best waveform support
4. **SQLite** - Simple, no setup, good enough for 25 tracks
5. **Local files only** - Download via yt-dlp, no streaming APIs

---

## Notes

- yt-dlp is the maintained fork of youtube-dl
- Groq free tier: 30 requests/minute, should be plenty
- wavesurfer.js can zoom/scroll waveforms, supports regions
- Camelot wheel visualization is optional stretch goal
- Songs folder should be gitignored (copyright)
