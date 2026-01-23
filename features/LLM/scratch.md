# Scratch - lil chef

**Token limit: ~500 tokens. Prune oldest content when exceeded.**

---

## Current Focus
Phase 2: Frontend & Import - React app with waveform visualization.

## Phase 1 Complete
Full analysis pipeline: ~49s per track
- BPM/key (essentia)
- Structure/beats (allin1)
- Stems (demucs via allin1)
- Genres (PANNs)
- Vocal type per segment (PANNs SED)
- Instruments on "other" stem (PANNs)
- Stem energy + flags (RMS)

## Phase 2 Tasks
- [ ] Vite + React + Tailwind setup
- [ ] wavesurfer.js integration
- [ ] Track upload
- [ ] Call /analyze API
- [ ] Track list view
- [ ] Basic playback

## Key Endpoints
```
POST /analyze   - Upload file, get TrackAnalysis
GET /health     - Server status
```

## Backend Running
```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload
```

## Next Up
- Create frontend/ directory
- Initialize React project with Vite
- Add wavesurfer.js for waveforms
