# CLAUDE.md - REMI (AI-Assisted Mix Editor)

## Git
- **Branch:** `LLM`
- **Commit to:** This feature's branch only
- **Merge to main:** When MVP is working

## What This Feature Does
Editor-primary DJ mix tool with AI copilot. User manipulates waveforms directly, REMI (the rat) suggests and explains.

**"Anyone can cook."** - REMI is the rat doing the work under your hat, like Remy in Ratatouille.

## Current Phase
**Phase 2A: Plan Tab (MVP)** - Two-track comparison with compatibility ratings and LLM suggestions.

## Key Files

### Documentation
| File | Purpose |
|------|---------|
| `MEMORY.md` | Status, phases, progress log |
| `scratch.md` | Working memory (keep under 500 tokens) |
| `~/.claude/plans/abundant-hatching-quiche.md` | **Full implementation plan** |

### Frontend
| File | Purpose |
|------|---------|
| `frontend/src/App.jsx` | Main layout, tab navigation |
| `frontend/src/components/TopBar.jsx` | Header with REMI logo |
| `frontend/src/components/PlanTab.jsx` | Track comparison (to create) |
| `frontend/src/components/EditTab.jsx` | Transition editor (to create) |
| `frontend/remi-logo.svg` | REMI logo (rat with waveform tail) |

### Backend
| File | Purpose |
|------|---------|
| `backend/main.py` | FastAPI server, all endpoints |
| `backend/analyzers/` | BPM, key, structure, tags, stem energy |
| `backend/render.py` | Mix rendering (to create) |
| `backend/cache.py` | SQLite caching |

## Commands
```bash
# Start backend
cd backend && source venv/bin/activate && uvicorn main:app --reload

# Start frontend
cd frontend && npm run dev

# Access
# Frontend: http://localhost:5173
# Backend:  http://localhost:8000
# API docs: http://localhost:8000/docs
```

## Existing API Endpoints
```
GET  /health              - System status
GET  /library             - List all tracks
GET  /library/analysis    - Get cached analysis by filepath
GET  /library/audio       - Stream audio file
POST /analyze             - Full track analysis
GET  /import/search       - Spotify search
POST /import/download/:id - Download from Spotify
GET  /activity            - Download/analysis progress
```

## Endpoints to Create (Phase 2)
```
POST /api/compare         - LLM generates compatibility explanation
POST /api/preview         - Render 15s transition preview
POST /api/render          - Render full mix
POST /api/timestretch     - Stretch track to target BPM
```

## Design Decisions
- **Editor-centric** (not chat-centric) - better portfolio piece
- **Proactive LLM** - direct API calls, no framework
- **Fixed thresholds** - BPM: 5%/10%, Key: Camelot rules
- **Two tabs** - Plan (compare) and Edit (transition)
- **2-song MVP** - multi-track sets in Phase 4

## Analysis Output Available
- BPM (essentia + allin1)
- Key + Camelot
- Segments (intro/verse/chorus/drop/outro)
- Beats + downbeats (for bar grid)
- Genres, vocal types, instruments (PANNs)
- Stem energy + flags (instrumental, breakdown, drop)
- Separated stems (vocals, drums, bass, other)

## Transition Styles (MVP)
- `blend` - smooth crossfade
- `cut` - hard switch

## Transition Styles (Post-MVP)
- `filter_sweep` - low-pass filter transition
- `echo_out` - delay/reverb trail
- `drop_swap` - switch exactly at the drop
- `backspin` - vinyl backspin effect
