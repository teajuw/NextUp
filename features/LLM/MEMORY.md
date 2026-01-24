# Feature: REMI - AI-Assisted Mix Editor

## Status
| Field | Value |
|-------|-------|
| Phase | Phase 2A: Plan Tab (MVP) |
| Branch | LLM |
| Last session | 2026-01-24 |
| Blocking | none |
| Next action | Implement Plan Tab - tab navigation, track comparison, compatibility panel |
| **Plan file** | `~/.claude/plans/abundant-hatching-quiche.md` |

---

## Project Reframe (v2)

**Old scope:** LLM-powered DJ that creates MP3 mixes from prompts (CLI-first).

**New scope:** Editor-primary interface with AI copilot.
- User manipulates waveforms directly, REMI suggests and explains
- Two tabs: **Plan** (compare & match tracks) and **Edit** (build the transition)
- Focus on 2-song mixes for MVP, multi-track sets later
- "Anyone can cook." - REMI is the rat doing the work under your hat

**Key design decisions:**
- Editor-centric (not chat-centric) - better for portfolio, shows complex skills
- Proactive LLM via direct API calls (no framework needed)
- Fixed compatibility thresholds (BPM 5%/10%, Key via Camelot rules)
- Beat/bar grid overlay from existing analysis (beats + downbeats)

---

## Implementation Phases

### Phase 1: Analysis Engine COMPLETE
Full analysis pipeline: ~49s per track (GPU accelerated)

| Feature | Status |
|---------|--------|
| BPM detection (essentia + allin1) | Done |
| Key detection (Camelot) | Done |
| Structure analysis (intro/verse/chorus/drop/outro) | Done |
| Beats & downbeats | Done |
| Stem separation (vocals, drums, bass, other) | Done |
| Genre detection (PANNs) | Done |
| Vocal type per segment (PANNs SED) | Done |
| Instrument detection (PANNs on stems) | Done |
| Stem energy + flags | Done |
| SQLite cache | Done |
| Spotify import pipeline | Done |

---

### Phase 2A: Plan Tab (MVP) CURRENT

Compare two tracks, assess compatibility, get REMI suggestions.

| Task | Status | Notes |
|------|--------|-------|
| Tab navigation (Plan/Edit) | [ ] | App.jsx |
| PlanTab component | [ ] | Two-track layout |
| TrackCard component | [ ] | Cover, metadata, mini waveform, play buttons |
| CompatibilityPanel | [ ] | BPM, Key, Genre, Energy ratings |
| RemiPanel | [ ] | LLM explanation + suggestions |
| POST /api/compare endpoint | [ ] | LLM generates explanation |
| POST /api/preview endpoint | [ ] | Render 15s clips |
| Play at other track's BPM | [ ] | Frontend pitch shift or backend stretch |
| Swap order functionality | [ ] | Recalculate all comparisons |

---

### Phase 2B: Edit Tab (MVP)

Fine-tune transition, preview, render final mix.

| Task | Status | Notes |
|------|--------|-------|
| EditTab component | [ ] | Dual waveforms |
| Beat/bar grid overlay | [ ] | Use beats + downbeats from analysis |
| Segment labels | [ ] | intro/verse/chorus/drop/outro |
| Draggable transition markers | [ ] | Snap to bar |
| TransitionControls | [ ] | Blend/Cut, duration |
| POST /api/render endpoint | [ ] | Full mix render |
| POST /api/timestretch endpoint | [ ] | BPM matching |
| Preview 15s clip | [ ] | Around transition point |
| Render full mix | [ ] | Download MP3 |

---

### Phase 3: Advanced Transitions (Post-MVP)

| Feature | Notes |
|---------|-------|
| Filter sweep | Low-pass filter transition |
| Echo out | Delay/reverb trail |
| Drop swap | Hard cut on drop |
| Looping | Extend sections |
| Stem control | Mute/solo during transition |
| Vinyl mode | Pitch changes with tempo |

---

### Phase 4: Multi-Track Sets (Post-MVP)

| Feature | Notes |
|---------|-------|
| 3+ track chains | A -> B -> C -> D |
| Set builder view | Timeline with all tracks |
| Auto-match BPMs | Smooth tempo curve |
| Suggest order | REMI reorders for flow |
| Batch render | Full set export |

---

## Key Files

**Frontend:**
- `frontend/src/App.jsx` - Main layout, tab navigation
- `frontend/src/components/TopBar.jsx` - Header with logo
- `frontend/src/components/PlanTab.jsx` - Track comparison (to create)
- `frontend/src/components/EditTab.jsx` - Transition editor (to create)

**Backend:**
- `backend/main.py` - FastAPI server
- `backend/analyzers/` - All analysis modules
- `backend/render.py` - Mix rendering (to create)

**Plan:**
- `~/.claude/plans/abundant-hatching-quiche.md` - Full implementation plan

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
| LLM | Claude API (direct calls) |

---

## Progress

### 2026-01-24 (Session 4)
- Major pivot: Editor-centric design (not chat-centric)
- Created comprehensive plan for Plan Tab + Edit Tab
- Finalized design decisions (thresholds, LLM style, features)
- Created REMI logo (rat with waveform tail)
- Updated TopBar with logo and "anyone can cook" slogan
- Plan file: `~/.claude/plans/abundant-hatching-quiche.md`

### 2026-01-23 (Session 3)
- Built frontend with React + Vite + Tailwind
- Integrated wavesurfer.js for waveform display
- Created Spotify import pipeline (search, download, analyze)
- Added activity tracking for downloads/analysis
- Volume controls, playback, segment visualization

### 2026-01-22 (Session 2)
- Reframed project from "auto-DJ" to "AI-Assisted Mix Editor"
- Added PANNs for genre/vocal type/instrument detection
- Implemented stem energy analysis with flags
- Phase 1 COMPLETE

### 2025-01-22 (Session 1)
- Initial project setup
- Basic analysis implementation
