# Finite State Machine - lil chef

> This file defines the core interaction loop. Update this when adding new states or transitions.

## State Diagram

```
                                         user says "change X"
                                    ┌──────────────────────────────┐
                                    │                              │
                                    ▼                              │
┌──────────┐    prompt    ┌──────────────────┐                     │
│   IDLE   │─────────────→│  PARSE_PROMPT    │                     │
└──────────┘              └────────┬─────────┘                     │
     ▲                             │                               │
     │                    ┌────────┴────────┐                      │
     │                    ▼                 ▼                      │
     │            ┌─────────────┐   ┌─────────────┐                │
     │            │  ANALYZING  │   │  (cached)   │                │
     │            └──────┬──────┘   └──────┬──────┘                │
     │                   │                 │                       │
     │                   └────────┬────────┘                       │
     │                            ▼                                │
     │                   ┌─────────────────┐                       │
     │         ┌────────→│    PLANNING     │←──────────────────────┤
     │         │         └────────┬────────┘                       │
     │         │                  │                                │
     │         │         ┌────────┴────────┐                       │
     │         │         ▼                 ▼                       │
     │    ┌─────────────────┐      ┌─────────────────┐             │
     │    │   CLARIFYING    │←────→│    PREVIEWING   │─────────────┘
     │    └────────┬────────┘      └────────┬────────┘
     │             │                        │
     │             │ answered               │ approved
     │             ▼                        ▼
     │    ┌─────────────────┐      ┌─────────────────┐
     │    │    PLANNING     │      │     MIXING      │
     │    └─────────────────┘      └────────┬────────┘
     │                                      │
     │                                      ▼
     │                             ┌─────────────────┐
     └─────────────────────────────│    COMPLETE     │
                                   └─────────────────┘
```

## States

### IDLE
- **Description:** Waiting for user input
- **Entry:** Session start, or after COMPLETE
- **Data:** None
- **Transitions:**
  - → PARSE_PROMPT (on user prompt)

### PARSE_PROMPT
- **Description:** Extract songs and intent from natural language
- **Entry:** User sends initial prompt
- **Data:**
  ```json
  {
    "raw_prompt": "mix levels into sandstorm smoothly",
    "songs": ["Avicii - Levels", "Darude - Sandstorm"],
    "intent": "smooth blend transition"
  }
  ```
- **Transitions:**
  - → ANALYZING (if any song not in cache)
  - → PLANNING (if all songs cached)

### ANALYZING
- **Description:** Run BPM, key, structure analysis on tracks
- **Entry:** Unknown tracks need analysis
- **Data:**
  ```json
  {
    "tracks_to_analyze": ["path/to/track.mp3"],
    "progress": "Analyzing structure... (45s)"
  }
  ```
- **Transitions:**
  - → PLANNING (analysis complete)

### PLANNING
- **Description:** LLM creates mix plan using track data
- **Entry:** All tracks analyzed
- **Data:**
  ```json
  {
    "mix_plan": {
      "tracks": [...],
      "transitions": [
        {
          "from_track": 0,
          "to_track": 1,
          "from_point": {"time": 165.2, "section": "outro"},
          "to_point": {"time": 32.5, "section": "verse1"},
          "style": "blend",
          "duration": 8.0,
          "bpm_adjust": "stretch_b_to_a",
          "key_adjust": null
        }
      ],
      "reasoning": "Mixing at Levels outro into Sandstorm verse..."
    }
  }
  ```
- **Transitions:**
  - → CLARIFYING (if ambiguous choices)
  - → PREVIEWING (plan ready)

### CLARIFYING
- **Description:** Ask user to make a choice
- **Entry:** LLM needs user decision
- **Data:**
  ```json
  {
    "question": "Sandstorm is 136 BPM, Levels is 126 BPM. Should I:",
    "options": [
      "Speed up Levels to 136",
      "Slow down Sandstorm to 126",
      "Meet in the middle at 131"
    ]
  }
  ```
- **Transitions:**
  - → PLANNING (user answered, re-plan with choice)

### PREVIEWING
- **Description:** Generate short clip (~15s) of transition
- **Entry:** Mix plan created
- **Data:**
  ```json
  {
    "preview_path": "/tmp/preview_001.mp3",
    "preview_range": {"start": 160.0, "end": 175.0},
    "transition_shown": 0
  }
  ```
- **Transitions:**
  - → PLANNING (user wants changes: "move it earlier")
  - → MIXING (user approves)
  - → CLARIFYING (user has question)

### MIXING
- **Description:** Generate full mix MP3
- **Entry:** User approved preview(s)
- **Data:**
  ```json
  {
    "output_path": "mix_20240122_143022.mp3",
    "progress": "Rendering... 45%"
  }
  ```
- **Transitions:**
  - → COMPLETE (mix done)

### COMPLETE
- **Description:** Deliver mix and explain what lil chef did
- **Entry:** Mix rendered successfully
- **Data:**
  ```json
  {
    "output_path": "mix_20240122_143022.mp3",
    "duration": 245.5,
    "explanation": "lil chef cooked up a 4:05 mix..."
  }
  ```
- **Transitions:**
  - → IDLE (user done)
  - → PLANNING (user wants to tweak)

---

## State Context Object

The FSM maintains a context object passed between states:

```python
@dataclass
class MixSession:
    state: str  # Current state name
    raw_prompt: str | None

    # Parsed from prompt
    song_queries: list[str]
    intent: str | None

    # Resolved tracks (after matching to library)
    tracks: list[Track]

    # Analysis results (from cache or fresh)
    analysis: dict[str, TrackAnalysis]

    # Current mix plan
    mix_plan: MixPlan | None

    # Conversation history (for LLM context)
    messages: list[Message]

    # Outputs
    preview_path: str | None
    output_path: str | None
```

---

## LLM Interaction Pattern

**Key insight:** LLM handles natural language ↔ structured data. Audio engine only sees clean JSON.

```
User: "move the transition a bit earlier"
              ↓
         [PREVIEWING state]
              ↓
LLM receives:
  - Current mix_plan JSON
  - User message
  - Track analysis data
              ↓
LLM outputs:
  - Updated mix_plan JSON (transition time adjusted)
  - Explanation: "Moved transition 4 seconds earlier to 2:41"
              ↓
         [Generate new preview]
```

**Natural language → Structured output examples:**

| User says | LLM interprets | Action |
|-----------|---------------|--------|
| "earlier" | `from_point.time -= 4.0` | Adjust transition |
| "smoother" | `style: "blend", duration += 4.0` | Longer crossfade |
| "harder" | `style: "cut"` | Hard cut |
| "use the drop" | Find drop in structure, set `from_point` | Snap to section |

---

## Open Questions

1. How to handle "I don't like it, try something else" (full re-plan?)
2. Max iterations before forcing a decision?
3. Should preview always include N seconds before/after transition?
