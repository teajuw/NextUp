# CLAUDE.md - Next-Up

## Project
LLM-powered DJ education tool. Teaches WHY transitions work, helps plan sets, explains music theory in DJ terms.

## Session Protocol

### On Start
1. Read this file (global context)
2. Navigate to the feature folder you're working on
3. Read that feature's CLAUDE.md, MEMORY.md, and scratch.md
4. Check the Status table in MEMORY.md for current state

### On End
1. Update feature's MEMORY.md:
   - Status table (phase, last session, next action)
   - Append to Progress section
   - Add any new Decisions
2. Update feature's scratch.md (prune to ~500 tokens if needed)
3. If code changes: commit to the feature's branch (see feature CLAUDE.md for branch name)

## Repo Structure
```
next-up/
├── CLAUDE.md                 # This file (global)
├── RESEARCH.md               # Initial research
├── INSPIRATION.md            # Mission and inspiration
├── features/
│   ├── template/             # Copy this for new features
│   ├── MVP/                  # Main MVP feature
│   └── <feature-name>/       # One folder per feature idea
└── shared(TODO).txt          # Future shared code (not yet created)
```

## Git Workflow
- Each feature folder = one git branch
- Branch name matches folder name: `features/MVP` → branch `MVP`
- Commit to feature branch, merge to main when complete

## Key Terms
| Term | Meaning |
|------|---------|
| Set | Continuous DJ performance (30 min to hours) |
| Transition | Blend between two tracks |
| Mix | Either a recorded set, or the act of blending |
| Stems | Isolated layers: vocals, drums, bass, other |
| Camelot | Key compatibility system (8A, 9B, etc.) |
| BPM | Beats per minute (tempo) |
| Beatmatching | Aligning beats of two tracks |

## Tech Stack
- Audio analysis: librosa, allin1, madmom
- Stem separation: Demucs (or SAM Audio)
- Mixing: pyCrossfade
- Backend: FastAPI, SQLite
- LLM: Claude API

## Anti-Goals
- Not auto-DJ (we teach, not replace)
- Not live performance tool
- Not music production software
