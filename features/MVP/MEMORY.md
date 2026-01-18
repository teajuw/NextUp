# Feature: MVP

## Status
| Field | Value |
|-------|-------|
| Phase | planning |
| Branch | MVP |
| Last session | 2026-01-17 |
| Blocking | none |
| Next action | Define specific MVP features and cut scope |

---

## Plan

### Goal
Build the minimum viable product that proves the concept: analyze audio tracks and explain why transitions between them would work (or not).

### Scope
- [ ] Track analysis engine (BPM, key, energy)
- [ ] Structure detection (intro, verse, chorus, outro)
- [ ] Camelot wheel implementation
- [ ] Compatibility scoring between two tracks
- [ ] Transition explainer (natural language output)
- [ ] CLI interface for testing

### Out of Scope
- Stem separation (later feature)
- Actual audio mixing/playback
- Web UI / API
- Streaming service integration
- Real-time analysis

### Tech/Approach
- librosa for BPM, energy, spectral features
- allin1 for structure segmentation
- Custom Camelot wheel logic (from RESEARCH.md)
- Claude API for natural language explanations
- Click/Typer for CLI

---

## Progress

### 2026-01-17
- Completed initial research phase (see RESEARCH.md)
- Defined project scope: DJ education tool, not auto-DJ
- Researched djay Pro - it handles performance, we handle education
- Designed documentation/tracking system (this structure)
- Key insight: focus on explaining WHY, not just executing

---

## Decisions

1. **Local files only for MVP** - Spotify API too restricted, simplifies scope
2. **CLI first** - Prove the logic works before building UI
3. **Education focus** - We explain transitions, djay executes them

---

## Notes

- RESEARCH.md has detailed tech stack recommendations
- Camelot wheel implementation is already sketched in RESEARCH.md
- allin1 library looks promising for structure detection
- Consider: should MVP include any audio output, or purely analysis?
