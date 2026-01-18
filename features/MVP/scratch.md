# Scratch - MVP

**Token limit: ~500 tokens. Prune oldest content when exceeded.**

---

## Current Focus

Plan complete. Ready to start Phase 1: Data Collection.

## Next Steps

1. Curate list of 25 club/EDM songs
2. Write download.py script with yt-dlp
3. Create songs/ folder (gitignored)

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
