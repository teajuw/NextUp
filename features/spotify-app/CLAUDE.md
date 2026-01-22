# CLAUDE.md - Spotify App

## Git
- **Branch:** `spotify-app`
- **Commit to:** This feature's branch only
- **Merge to main:** When feature is complete and tested

## What This Feature Does
Spotify-integrated DJ analysis tool. Imports playlists from Spotify, downloads audio via YouTube (since Spotify deprecated their audio features API), analyzes with librosa, and provides track comparison with DJ-focused compatibility scoring (BPM, key/Camelot, energy).

## Scope

### Included (Phase 1)
- Spotify OAuth + Premium check
- Playlist import → analysis queue
- YouTube matching with scoring algorithm
- Librosa analysis (BPM, key, energy, structure, peaks)
- Browse tab: filter by artist/genre, search, mini waveforms
- Compare tab: 2-track comparison with compatibility colors
- Spotify Web Playback SDK with waveform seek

### Not Included (Phase 1)
- Auto-set sequencing
- Playlist export
- Non-Spotify URL import
- ML genre detection
- Mix generation/export

## Key Files
```
features/spotify-app/
├── CLAUDE.md        # This file
├── MEMORY.md        # Full plan, decisions, progress
├── scratch.md       # Working memory (~500 tokens)
├── src/
│   ├── api/         # FastAPI backend
│   ├── db/          # SQLite models
│   ├── scripts/     # Analysis pipeline
│   └── auth/        # Spotify OAuth
├── frontend/        # React app
├── songs/           # Downloaded MP3s (gitignored)
└── requirements.txt
```

## Commands
```bash
# Backend
cd src && uvicorn api.main:app --reload

# Frontend
cd frontend && npm run dev

# Analysis (manual)
python src/scripts/analyze.py
```

## Dependencies
- Python 3.10+
- librosa, pydub (audio analysis)
- yt-dlp (YouTube download)
- FastAPI (backend)
- spotipy or raw OAuth (Spotify auth)
- React + Vite (frontend)
- Spotify Web Playback SDK (playback)

## Environment Variables
```
SPOTIFY_CLIENT_ID=xxx
SPOTIFY_CLIENT_SECRET=xxx
SPOTIFY_REDIRECT_URI=http://localhost:5173/callback
```

## Notes
- Spotify deprecated audio features API Nov 2024 - we must use YouTube + librosa
- yt-dlp needs 3-6 sec delay between downloads to avoid throttling
- Analysis is shared across users (keyed by spotify_id)
- Genre comes from Spotify artist API, stored as `genre_artist`
- BPM thresholds: Green ≤5%, Yellow 5-10%, Red >10%
