# Feature: lil chef - AI-Assisted Mix Editor

## Status
| Field | Value |
|-------|-------|
| Phase | Phase 1: Analysis Engine ✅ COMPLETE |
| Branch | LLM |
| Last session | 2026-01-22 |
| Blocking | none |
| Next action | Phase 2: Frontend & Import (React + wavesurfer.js) |

---

## Project Reframe

**Old scope:** LLM-powered DJ that creates MP3 mixes from prompts.

**New scope:** AI-Assisted Mix Editor - work on mixes without time pressure.
- Visual editor with waveforms and playback
- LLM assists with transition suggestions, not full automation
- Focus on learning and understanding WHY transitions work
- "Anyone can mix." - lil chef is the rat doing the work under your hat.

---

## Implementation Phases

### Phase 1: Analysis Engine ✅ COMPLETE
Extract data from audio files for the editor and LLM.

**Performance:** ~49s per track (GPU accelerated)

| Task | Status | Notes |
|------|--------|-------|
| BPM detection | ✅ | essentia + allin1 (both for comparison) |
| Key detection | ✅ | essentia with Camelot wheel |
| Structure analysis | ✅ | allin1 segments (intro/verse/chorus/drop/outro) |
| Beats & downbeats | ✅ | allin1 beat tracking |
| Stem separation | ✅ | demucs via allin1 (vocals, drums, bass, other) |
| Genre detection | ✅ | PANNs CNN14 (~1s on GPU) |
| Vocal type per segment | ✅ | PANNs SED on vocals stem |
| Instrument detection | ✅ | PANNs on "other" stem (10x better than full mix) |
| Stem energy analysis | ✅ | RMS energy with flags (instrumental, breakdown, etc.) |
| SQLite cache | ✅ | Hash-based, instant on cache hit |
| API endpoint | ✅ | `POST /analyze` returns full TrackAnalysis |

**Key Files:**
- `backend/main.py` - FastAPI server with `/analyze` endpoint
- `backend/analyzers/structure.py` - allin1 + demucs integration
- `backend/analyzers/tags.py` - PANNs for genres/vocals/instruments
- `backend/analyzers/stem_energy.py` - RMS energy analysis
- `backend/cache.py` - SQLite caching

---

### Phase 2: Frontend & Import (NEXT)
React app with waveform visualization and track management.

| Task | Status | Notes |
|------|--------|-------|
| Vite + React + Tailwind setup | [ ] | |
| wavesurfer.js integration | [ ] | Waveform display |
| Track upload/import | [ ] | Local files |
| Analysis trigger | [ ] | Call backend API |
| Track list view | [ ] | Show analyzed tracks |
| Basic playback | [ ] | Play/pause/seek |

---

### Phase 3: Mix Editor
Visual editor for arranging transitions.

| Task | Status | Notes |
|------|--------|-------|
| Dual waveform view | [ ] | Track A and Track B |
| Segment visualization | [ ] | Show structure over waveform |
| Beat grid overlay | [ ] | Downbeat markers |
| Stem playback | [ ] | Mute/solo individual stems |
| Transition point selection | [ ] | Click to set mix point |
| Crossfade preview | [ ] | ~15s around transition |

---

### Phase 4: LLM Integration
LLM suggests transitions and explains choices.

| Task | Status | Notes |
|------|--------|-------|
| System prompt | [ ] | DJ fundamentals, tool descriptions |
| Transition suggestions | [ ] | Given two tracks, suggest mix points |
| Clarification dialog | [ ] | Multi-turn conversation |
| Explain reasoning | [ ] | Why this transition works |

---

### Phase 5: Export & Multi-track
Render final mix and support more than 2 tracks.

| Task | Status | Notes |
|------|--------|-------|
| Audio time stretch | [ ] | pyrubberband for BPM matching |
| Crossfade render | [ ] | pydub |
| MP3 export | [ ] | Final output |
| Multi-track timeline | [ ] | 3+ tracks in sequence |

---

### Phase 6: Explanation & Learning
After creating a mix, help user understand how to do it for real.

| Task | Status | Notes |
|------|--------|-------|
| Generate tutorial | [ ] | Step-by-step instructions |
| DJ equipment mapping | [ ] | "On a CDJ, you would..." |
| Technique breakdown | [ ] | Explain EQ, phrasing, beatmatch |
| Practice tips | [ ] | What to listen for |

---

## Data Shapes

### TrackAnalysis (Phase 1 output)
```json
{
  "file_hash": "abc123",
  "filename": "levels.mp3",
  "duration": 238.7,
  "bpm": {"allin1": 118.0, "essentia": 117.0},
  "key": "A",
  "mode": "minor",
  "camelot": "8A",
  "key_confidence": 0.72,
  "structure": [
    {
      "label": "verse",
      "start": 16.3,
      "end": 33.2,
      "vocal_type": [{"label": "Speech", "confidence": 0.40}],
      "instruments": [],
      "energy": {
        "vocals": 0.17,
        "drums": 0.27,
        "bass": 0.01,
        "other": 0.05,
        "flags": []
      }
    }
  ],
  "beats": [0.38, 0.89, 1.4, ...],
  "downbeats": [0.38, 2.43, 4.48, ...],
  "genres": [{"label": "Electronic music", "confidence": 0.8}],
  "stems": {
    "directory": "/path/to/demix/htdemucs/trackname",
    "vocals": "vocals.wav",
    "drums": "drums.wav",
    "bass": "bass.wav",
    "other": "other.wav"
  }
}
```

---

## Tech Stack

| Component | Library |
|-----------|---------|
| BPM/Key | essentia |
| Structure/Stems | allin1 + demucs |
| Audio tagging | PANNs CNN14 |
| Audio editing | pydub, pyrubberband |
| Backend | FastAPI |
| Cache | SQLite |
| Frontend | React + Vite + Tailwind |
| Waveforms | wavesurfer.js |
| LLM | Claude API (anthropic) |

---

## Decisions

1. **Visual editor, not auto-DJ** - User controls the mix, LLM assists
2. **React + wavesurfer.js** - Best waveform visualization for web
3. **Local dev first** - No deployment complexity for now
4. **PANNs on stems** - 10x better instrument detection on isolated audio
5. **Stem energy flags** - instrumental, breakdown, acapella, drop
6. **Keep demucs stems** - Enable stem playback in editor

---

## Progress

### 2026-01-22 (Session 2)
- Reframed project from "auto-DJ" to "AI-Assisted Mix Editor"
- Added PANNs for genre/vocal type/instrument detection
- Implemented stem energy analysis with flags
- Fixed allin1 to preserve stems (keep_byproducts=True)
- Created full pipeline with all Phase 1 features
- Phase 1 COMPLETE: ~49s per track analysis

### 2025-01-22 (Session 1)
- Designed FSM with 7 states
- Made key decisions
- Created project documentation
- Implemented basic analysis (BPM, key, structure)
