# Ideas & Future Directions

## Auto-Set Creation

### Why existing tools fail
- Rekordbox/Serato: basic BPM/key matching, no sequencing
- Mixed In Key: pairwise harmonic suggestions only
- Spotify: vibes-based, ignores mixability

### Hard problems to solve

1. **Energy arc** - What shape should the set be? Context-dependent (opening vs peak vs closing)

2. **Path problem** - A→B works, B→C works, but A→B→C might feel wrong. It's sequential, not pairwise.

3. **Style coherence** - Same BPM/key doesn't mean same vibe. Dark techno ≠ vocal house.

4. **Transition points** - Where to mix? Outro→intro? Chorus→chorus? Drop swap?

### Proposed approach

```
Graph-based set generation:
- Nodes = tracks
- Edges = transition quality score:
  - BPM compatibility (0-3% diff ideal)
  - Key compatibility (Camelot distance)
  - Energy delta (smooth vs jump)
  - Style similarity (genre, mood)
  - Structure alignment (where transitions work)

- Find optimal path given constraints:
  "60 min, 120→128 BPM, energy: build→peak→sustain"
```

### Educational angle
Auto-generation should EXPLAIN choices:
> "Track 3→4: energy lift via key change (8A→9B)"
> "Track 4→5: sustain energy, tempo push 126→128"

This teaches while helping.

---

## DJ Philosophy Notes

### Two main philosophies

**1. The Selector (track-first)**
- Records speak for themselves
- Minimal mixing, clean transitions
- Personality through *taste*
- Examples: vinyl diggers, hip-hop, house purists

**2. The Performer (DJ-first)**
- Heavy mixing, layering, effects
- Creating something new
- Personality through *manipulation*
- Examples: festival EDM, turntablism

Most DJs blend both approaches.

### What makes a good DJ
- Reading energy (crowd/moment)
- Knowing *when* to transition, not just *how*
- Deep library to pivot
- Ego management - serving the moment

---

## Data We Already Have
- BPM, key, camelot
- Energy (0-1)
- Duration
- Structure segments (intro/verse/chorus/outro with timestamps)
- Waveform peaks

## Data We'd Need for Auto-Sets
- Genre/style tags (could use LLM to infer from title/artist)
- Mood classification
- "Mixability" scores between track pairs
- Transition point suggestions (which segments work together)
