# Scratch - MVP

**Token limit: ~500 tokens. Prune oldest content when exceeded.**

---

## Current Focus

Phase 1: Data Collection - downloading 25 songs

## Next Steps

1. Create songs.txt with YouTube search queries for 25 tracks
2. Run download.py on songs.txt
3. Verify all 25 downloaded successfully

## Playlist Source

"100 Most Iconic EDM Songs" (Spotify) - using first 25 tracks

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
