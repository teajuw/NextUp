# CLAUDE.md - MVP

## Git
- **Branch:** `MVP`
- **Commit to:** `MVP` branch only
- **Merge to main:** When MVP is complete and tested

## What This Feature Does
The minimum viable product - a cohesive first version that proves the concept works. Combines core features into a usable tool that can analyze tracks and explain why transitions work.

## Scope

### Included
- Track analysis (BPM, key, structure)
- Camelot wheel compatibility checking
- Basic transition explanation ("these tracks work because...")
- CLI interface for testing

### Not Included (for later features)
- Stem separation
- Actual audio mixing/crossfading
- Web UI
- Spotify/streaming integration
- Real-time analysis

## Key Files
- src/              # Source code
- tests/            # Tests
- MEMORY.md         # Plan + Progress + Status
- scratch.md        # Working memory

## Commands
[To be added as we build]

## Dependencies
- Python 3.10+
- librosa
- allin1 (for structure)
- Click or Typer (CLI)

## Notes
- This is the "prove it works" version
- Focus on local audio files only
- Keep it simple - complexity comes in later features
