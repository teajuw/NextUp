# Scratch - REMI

**Token limit: ~500 tokens. Prune oldest content when exceeded.**

---

## Current Focus
**Phase 2A: Plan Tab (MVP)**

Full plan: `~/.claude/plans/abundant-hatching-quiche.md`

## Next Tasks
1. Add tab navigation to App.jsx (Plan / Edit)
2. Create PlanTab.jsx - two-track comparison layout
3. Create TrackCard.jsx - cover, metadata, mini waveform, play buttons
4. Create CompatibilityPanel.jsx - BPM, Key, Genre, Energy ratings
5. Add POST /api/compare endpoint - LLM generates explanation
6. Create RemiPanel.jsx - suggestions + preview buttons

## Compatibility Thresholds
- BPM: <5% Good, 5-10% Neutral, >10% Bad
- Key: Same/+/-1 Good, +/-2 Neutral, else Bad
- Genre: Same family Good, adjacent Neutral, opposite Bad
- Energy: <20% Good, 20-50% Neutral, >50% Bad

## Key Endpoints (Existing)
```
GET  /library/analysis?filepath=  - Get cached analysis
GET  /library/audio              - Stream audio
```

## Key Endpoints (To Create)
```
POST /api/compare   - LLM explanation + suggestions
POST /api/preview   - Render 15s clip
POST /api/render    - Render full mix (Phase 2B)
```

## Logo
- `frontend/remi-logo.svg` - rat with waveform tail
- TopBar updated with logo + "anyone can cook"
