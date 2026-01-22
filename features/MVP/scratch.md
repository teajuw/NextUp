# Scratch - MVP

**Token limit: ~500 tokens. Prune oldest content when exceeded.**

---

## Current Focus

Phase 3: Backend API

## Next Steps

1. FastAPI setup with routes
2. GET /tracks endpoint
3. POST /compare endpoint
4. Groq LLM integration for explanations

## Tech Debt

- Numba cache workaround in analyze.py (NUMBA_CACHE_DIR=/tmp/numba_cache)
- allin1 structure detection skipped for now

## Quick Commands

```bash
# Install yt-dlp
pip install yt-dlp

# Download single song
yt-dlp -x --audio-format mp3 --audio-quality 0 "URL"

# Install librosa + allin1
pip install librosa
pip install git+https://github.com/mir-aidj/all-in-one
```

## Groq Setup

- API: https://console.groq.com
- Free tier: 30 req/min
- Model: llama-3.1-70b-versatile or mixtral-8x7b

## Temp Notes

- wavesurfer.js docs: https://wavesurfer.xyz/
- Need to gitignore songs/ folder
