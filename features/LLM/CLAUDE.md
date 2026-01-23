# CLAUDE.md - lil chef

## Git
- **Branch:** `LLM`
- **Commit to:** This feature's branch only
- **Merge to main:** When MVP is working

## What This Feature Does
LLM-powered DJ that creates actual MP3 mixes from prompts. "Vibe coding for DJing."

The LLM ("lil chef") is a rat AI that does the real mixing work while the user takes credit - like Remy in Ratatouille. **Anyone can mix.**

## Scope

### Included (MVP)
- Mix 2+ songs into single MP3 output
- LLM decides WHERE to transition (using structure analysis)
- LLM decides HOW to transition (blend, cut, etc.)
- Interactive clarification (ask user about choices)
- Preview clips before final render
- BPM matching, key matching

### Not Included (Later)
- Web UI (CLI first)
- 10+ song sets
- Real-time playback
- Auto-library scanning
- Effects beyond basic crossfade

## Key Files
- `src/` - Source code
- `tests/` - Tests
- `MEMORY.md` - Plan + Progress + Status
- `FSM.md` - Finite State Machine design (referenced by MEMORY.md)
- `scratch.md` - Working memory

## Commands
```bash
# Analyze a track
python -m lilchef analyze path/to/track.mp3

# Interactive mix session
python -m lilchef mix

# Quick mix (no interaction)
python -m lilchef mix --yolo "blend levels into sandstorm"
```

## Dependencies
- **essentia** - BPM, key detection
- **allin1** - Structure analysis (intro/verse/chorus/outro)
- **pydub** - Audio manipulation (crossfade, concat)
- **pyrubberband** - Time stretch, pitch shift
- **anthropic** - Claude API for LLM
- **click** - CLI

## DJ Lingo (LLM vocabulary)
Transition styles lil chef understands:
- `blend` - smooth crossfade (default)
- `cut` - hard switch, no overlap
- `echo_out` - delay/reverb trail off
- `filter_sweep` - low-pass filter transition
- `drop_swap` - switch exactly at the drop

## Notes
- All analysis results cached in SQLite
- Songs from local folder OR upload
- System prompt contains DJ fundamentals (~500 tokens)
- See FSM.md for state machine design
