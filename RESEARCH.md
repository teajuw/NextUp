# LLM DJ App - Preliminary Research

## Executive Summary

Building an LLM-powered DJ app requires navigating several technical and legal constraints. The biggest challenge is **Spotify's API restrictions** - you cannot download audio files and the Audio Features API is now deprecated for new apps. However, viable paths exist using alternative audio sources and Python DJ libraries.

**Primary Use Case**: DJ education and transition planning tool - explaining *why* transitions work, not just executing them.

---

## 1. Spotify API: Current State (January 2025)

### What Still Works

| Category | Endpoint | Notes |
|----------|----------|-------|
| **Search** | `/search` | Requires auth, use client credentials |
| **Metadata** | `/tracks`, `/albums`, `/artists` | Names, images, popularity, release dates |
| **User Data** | `/me/top/tracks`, `/me/top/artists` | Last 4 weeks, 6 months, all-time |
| **Playlists** | `/playlists`, `/me/playlists` | Full CRUD operations |
| **Playback** | `/me/player/*` | Play, pause, seek, queue (**Premium only**) |
| **Library** | `/me/tracks`, `/me/albums` | Saved items |

### What's Deprecated (Nov 27, 2024)
- `GET /audio-features/{id}` - BPM, key, energy, danceability
- `GET /recommendations` - Seeded track recommendations
- `GET /artists/{id}/related-artists` - Similar artists
- Audio previews - Removed entirely

### Critical Limitation: Development Mode
Since May 2025, apps are stuck in **development mode (25 users max)** unless you meet strict criteria. For personal/experimental use it's fine, but you can't build a public product on it without partnership.

### Workaround Strategy
Use Spotify for search/metadata only, cross-reference via ISRC to other sources for audio/analysis. The iTunes Search API is a viable fallback for basic metadata without auth requirements.

### Sources
- [State of Spotify Web API Report 2025](https://spotify.leemartin.com/)
- [Spotify API Changes Announcement](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api)
- [Spotify Extended Access Criteria Update](https://developer.spotify.com/blog/2025-04-15-updating-the-criteria-for-web-api-extended-access)

---

## 2. Use Case Analysis

### Viability Assessment

| Use Case | Viability | Rationale |
|----------|-----------|-----------|
| **DJ learning/teaching tool** | ⭐⭐⭐⭐⭐ | Huge market gap - no interactive feedback tools exist |
| **Visual compatibility display** | ⭐⭐⭐⭐⭐ | Camelot wheels exist but aren't integrated with analysis |
| **Transition idea generation** | ⭐⭐⭐⭐ | LLM + compatibility engine suggests creative transitions |
| **Pre-planned set creation** | ⭐⭐⭐⭐ | Great for bedroom DJs preparing before gigs |
| **Live performance aid** | ⭐⭐ | Latency issues, DJs prefer muscle memory live |
| **Auto-DJ for venues** | ⭐⭐⭐ | Already solved by existing products |

### The Underserved Opportunity: Teaching

The killer feature is **explaining why transitions work**:

```
User: "Why did DJ X transition from Track A to Track B here?"

App shows:
→ Key compatibility (8A → 9A, energy boost)
→ BPM match (126 → 128, gradual increase)
→ Energy curve (both tracks peak at similar points)
→ Structure alignment (outro of A overlaps intro of B)
→ Option to try it yourself with the same tracks
```

Current DJ learning is:
1. Watch YouTube tutorials (passive)
2. Buy expensive software (Rekordbox, Serato)
3. Trial and error alone

An LLM that can **explain** transitions, not just execute them, is genuinely novel.

### Project Value Beyond Market
Even without commercial viability, this project touches:
- Audio signal processing (librosa, FFT, spectral analysis)
- ML/embeddings (track similarity, mixability scoring)
- LLM tool use and agents
- API integration patterns
- Real-time audio manipulation
- Data pipeline design (crawling DJ setlists)

---

## 3. Alternative Audio Sources

Since Spotify won't provide audio files, you'll need alternatives:

### Option A: YouTube/YouTube Music (via spotDL pattern)
- Tools like `spotDL` match Spotify metadata to YouTube audio
- Legal gray area - not recommended for production
- Quality inconsistent

### Option B: Licensed APIs with Audio Access
| API | Audio Access | Notes |
|-----|-------------|-------|
| **Deezer API** | 30-sec previews (full with partnership) | Similar metadata to Spotify |
| **SoundCloud API** | Full tracks (user-uploaded) | Great for indie/electronic |
| **Napster API** | Full playback (licensed) | Requires partnership |
| **Apple Music** | 30-sec previews | Better than Spotify (which removed previews) |

### Option C: Free Music Archives
- **Free Music Archive (FMA)** - CC-licensed tracks, used in research
- **MTG-Jamendo Dataset** - 55,000+ CC tracks with genre tags
- **CCMixter** - Remix-friendly CC music

### Option D: Local Files (Recommended)
- User provides their own music library
- Full control, no API restrictions
- Most practical for a DJ app

---

## 4. Audio Feature Analysis (Replacing Spotify)

Since Spotify's Audio Features are gone, alternatives:

### Cyanite (Commercial)
- Professional music AI analysis
- Provides: BPM, key, energy, mood, genre, and more
- Paid service

### DIY with Librosa + essentia
```python
import librosa

# Load audio
y, sr = librosa.load('track.mp3')

# Extract features
tempo, beats = librosa.beat.beat_track(y=y, sr=sr)
chroma = librosa.feature.chroma_cqt(y=y, sr=sr)  # For key detection
rms = librosa.feature.rms(y=y)  # Energy proxy
spectral_centroid = librosa.feature.spectral_centroid(y=y, sr=sr)  # Brightness
```

### Key Detection Libraries
- **keyfinder** - Accurate musical key detection
- **madmom** - State-of-the-art beat tracking
- **essentia** - Comprehensive music analysis (MusicBrainz uses it)

---

## 5. Song Structure Segmentation

### allin1 - All-In-One Music Structure Analyzer
Primary tool for detecting intro, verse, chorus, drop, outro: [GitHub - allin1](https://github.com/mir-aidj/all-in-one)

```python
import allin1

# Analyze a track
result = allin1.analyze("track.mp3")

# Returns:
{
    "bpm": 128.0,
    "beats": [0.0, 0.47, 0.94, ...],  # Beat timestamps
    "downbeats": [0.0, 1.88, 3.76, ...],  # Bar starts
    "segments": [
        {"label": "intro", "start": 0.0, "end": 15.2},
        {"label": "verse", "start": 15.2, "end": 45.8},
        {"label": "chorus", "start": 45.8, "end": 76.4},
        {"label": "break", "start": 76.4, "end": 91.6},
        {"label": "chorus", "start": 91.6, "end": 122.2},
        {"label": "outro", "start": 122.2, "end": 137.0}
    ]
}
```

**Supported segment labels**: `intro`, `outro`, `verse`, `chorus`, `bridge`, `break`, `inst`, `solo`, `start`, `end`

### Other Structure Tools

| Tool | What It Does | Best For |
|------|--------------|----------|
| [**allin1**](https://pypi.org/project/allin1/) | Full structure analysis + BPM + beats | Primary tool |
| [**Demucs**](https://github.com/facebookresearch/demucs) | Stem separation (drums/bass/vocals/other) | Isolating elements |
| [**chorus-detection**](https://github.com/dennisvdang/chorus-detection) | CRNN model, YouTube input | Finding hooks |
| **ruptures** | Change-point detection | Custom segmentation |
| **madmom** | Beat/downbeat tracking | Precise timing |

### Sources
- [allin1 PyPI](https://pypi.org/project/allin1/)
- [Demucs GitHub](https://github.com/facebookresearch/demucs)

---

## 6. SAM Audio - Segment Anything for Audio

Meta's SAM Audio (December 2025) enables text-prompted audio separation: [GitHub - SAM Audio](https://github.com/facebookresearch/sam-audio)

### Capabilities

| Prompt Type | Example | DJ App Use |
|-------------|---------|------------|
| **Text** | "vocals", "drums", "synth lead" | Isolate stems for mixing |
| **Visual** | Click on spectrogram region | Extract specific sounds |
| **Temporal span** | Mark 0:32-0:45 | "Give me just this section" |

### Integration Examples
```python
# Extract just the vocals for a mashup
sam_audio.separate(track, prompt="singing voice")

# Get the drop without the buildup
sam_audio.separate(track, span=(120.0, 150.0))

# Isolate that specific synth you want to loop
sam_audio.separate(track, prompt="lead synthesizer melody")
```

### SAM Audio vs Demucs

| Feature | Demucs | SAM Audio |
|---------|--------|-----------|
| Stems | Fixed 4 (drums, bass, vocals, other) | Any describable sound |
| Prompting | None | Text, visual, temporal |
| Quality | Excellent | State-of-the-art |
| Flexibility | Low | Very high |

**Recommendation**: Use SAM Audio for creative isolation, Demucs as fallback for standard stems.

### Sources
- [SAM Audio GitHub](https://github.com/facebookresearch/sam-audio)
- [SAM Audio Paper](https://arxiv.org/abs/2512.18099)

---

## 7. Python DJ Libraries

### Core Libraries

| Library | Purpose | Key Features |
|---------|---------|--------------|
| **pydub** | Simple audio manipulation | Slicing, crossfades, format conversion |
| **librosa** | Audio analysis | Beat detection, pitch shifting, time stretching |
| **pyCrossfade** | DJ-style transitions | Beat-matched crossfades, BPM shifting, EQ modification |
| **aupyom** | Real-time manipulation | Live pitch/time-scale modification |
| **AudioStretchy** | Time stretching | Fast, high-quality tempo changes without pitch shift |
| **rubberband** | Pro time-stretching | Industry-standard algorithm (requires CLI install) |

### pyCrossfade Deep Dive
Most promising for transitions:
```python
from pycrossfade import Song, crossfade

song1 = Song("track1.mp3")
song2 = Song("track2.mp3")

# Creates beat-matched transition over 4 bars
output = crossfade(song1, song2, bars=4)
output.export("mixed.mp3")
```

Features:
- Beat matching at bar level
- Gradual BPM shifting
- EQ modification during transition
- Uses madmom for beat tracking
- Requires: libsndfile, rubberband-cli, ffmpeg

### AI-MiniDJ Project
Full pipeline example: [GitHub - AI-MiniDJ](https://github.com/JohanesSetiawan/AI-MiniDJ)
- Feature extraction with librosa (BPM, key, energy)
- PyTorch neural network for "mixability scoring"
- Beat-synced crossfades with EQ filtering
- Time-stretching for tempo matching

---

## 8. LLM Integration Patterns

### Existing Projects

| Project | Approach |
|---------|----------|
| [spotify-chat](https://github.com/trancethehuman/spotify-chat) | Natural language Spotify control via GPT |
| [spotify-mcp](https://github.com/varunneal/spotify-mcp) | MCP server for Claude/Cursor integration |
| [llm-dj](https://github.com/jqhoogland/llm-dj) | LLM-powered playlist curation |
| [LangChain Agents + Spotify](https://github.com/RamVegiraju/GenAI-Samples/blob/master/LangChain-Agents-Spotify/langchain-agents-spotify.ipynb) | Custom tools for Spotify API |

### Tool Definitions for LLM
```python
tools = [
    {
        "name": "search_tracks",
        "description": "Search for tracks by name, artist, or mood",
        "parameters": {"query": "string", "limit": "int"}
    },
    {
        "name": "analyze_track",
        "description": "Get BPM, key, energy, and structure of a track",
        "parameters": {"track_id": "string"}
    },
    {
        "name": "get_compatible_tracks",
        "description": "Find tracks compatible for mixing based on Camelot wheel",
        "parameters": {"track_id": "string", "energy_range": "float"}
    },
    {
        "name": "explain_transition",
        "description": "Explain why two tracks mix well or poorly",
        "parameters": {"track_a": "string", "track_b": "string"}
    },
    {
        "name": "queue_transition",
        "description": "Queue a DJ transition between two tracks",
        "parameters": {"from_track": "string", "to_track": "string", "bars": "int"}
    },
    {
        "name": "isolate_section",
        "description": "Extract a specific section or stem from a track",
        "parameters": {"track_id": "string", "target": "string"}  # e.g., "chorus", "vocals"
    },
    {
        "name": "execute_mix",
        "description": "Execute the queued transitions and export",
        "parameters": {"output_file": "string"}
    }
]
```

---

## 9. Harmonic Mixing & The Camelot Wheel

### How It Works
The Camelot Wheel maps musical keys to alphanumeric codes (1A-12B):
- **Outer ring**: Major keys (B)
- **Inner ring**: Minor keys (A)
- Numbers 1-12 represent the circle of fifths

### Compatibility Rules
From any position, you can mix to:
1. **Same code** (e.g., 8A → 8A) - Perfect match
2. **Adjacent numbers** (e.g., 8A → 7A or 9A) - Smooth transition
3. **Same number, different letter** (e.g., 8A → 8B) - Relative major/minor
4. **+1 energy boost** (e.g., 8A → 9A) - Noticeable but powerful

### Implementation
```python
CAMELOT_WHEEL = {
    'C': '8B',  'Am': '8A',
    'G': '9B',  'Em': '9A',
    'D': '10B', 'Bm': '10A',
    'A': '11B', 'F#m': '11A',
    'E': '12B', 'C#m': '12A',
    'B': '1B',  'G#m': '1A',
    'F#': '2B', 'D#m': '2A',
    'Db': '3B', 'Bbm': '3A',
    'Ab': '4B', 'Fm': '4A',
    'Eb': '5B', 'Cm': '5A',
    'Bb': '6B', 'Gm': '6A',
    'F': '7B',  'Dm': '7A',
}

def get_compatible_keys(camelot_code):
    """Return list of compatible Camelot codes for mixing."""
    num = int(camelot_code[:-1])
    letter = camelot_code[-1]

    compatible = [
        camelot_code,  # Same key
        f"{(num % 12) + 1}{letter}",  # +1
        f"{((num - 2) % 12) + 1}{letter}",  # -1
        f"{num}{'A' if letter == 'B' else 'B'}",  # Relative major/minor
    ]
    return compatible
```

### Sources
- [Mixed In Key - Harmonic Mixing Guide](https://mixedinkey.com/harmonic-mixing-guide/)
- [DJ.Studio - Camelot Wheel Guide](https://dj.studio/blog/camelot-wheel)
- [MixOrMiss - Interactive Camelot Wheel](https://www.mixormiss.com/wheel)

---

## 10. Transition Research & Datasets

### Academic Research

| Paper/Project | Key Contribution |
|--------------|------------------|
| **DJtransGAN (ICASSP 2022)** | GAN for generating DJ transitions |
| **Music Puzzle Game** | Self-supervised learning for track compatibility |
| **DigiDJ** | Track-pair co-occurrence from real DJ setlists |
| **Princeton Supervised Learning** | CNN predicting volume/EQ control signals |

### Available Datasets

| Dataset | Contents | Size |
|---------|----------|------|
| **1001Tracklists** | Real DJ setlists with track pairs | Millions of setlists |
| **Livetracklist** | DJ mixes with annotated boundaries | 7,064 segments from 284 mixes |
| **MTG-Jamendo** | CC-licensed EDM tracks | 55,000+ tracks |
| **FMA (Free Music Archive)** | CC-licensed diverse genres | 100,000+ tracks |

### Recommended Dataset: Track Transition Pairs
Instead of tempo→key mapping, collect what good DJs actually do:
```python
{
    "track_a": {"bpm": 126, "key": "8A", "energy": 0.7},
    "track_b": {"bpm": 128, "key": "9A", "energy": 0.8},
    "transition_quality": 0.92,  # Human-rated or play count
    "source": "1001tracklists",
    "dj": "Charlotte de Witte"
}
```

### Sources
- [DJtransGAN GitHub](https://github.com/ChenPaulYu/DJtransGAN)
- [AI-MiniDJ GitHub](https://github.com/JohanesSetiawan/AI-MiniDJ)
- [Automatic DJ Transitions Paper](https://www.researchgate.net/publication/355229370_Automatic_DJ_Transitions_with_Differentiable_Audio_Effects_and_Generative_Adversarial_Networks)

---

## 11. Backend Architecture Principles

### Contract-First Development (Frontend Last)

**The Problem**: Building frontend and backend simultaneously causes cascading rewrites when API shapes change.

**The Solution**: Define API contracts before writing code.

```python
# Define contract FIRST - this is the source of truth
# endpoints.yaml or OpenAPI spec

GET /tracks/{id}
Response: {
    "id": str,
    "title": str,
    "bpm": float,
    "key": str,  # Camelot notation
    "energy": float,  # 0.0-1.0
    "structure": list[Segment],
    "compatible_keys": list[str]
}

POST /mix
Request: {
    "track_ids": list[str],
    "transition_bars": int
}
Response: {
    "mix_id": str,
    "status": "processing" | "complete",
    "download_url": str | null
}
```

**Rules**:
1. Never expose database schema directly - transform at API boundary
2. Version your API (`/api/v1/tracks`)
3. Frontend mocks first - build UI with fake data
4. Backend tests against contract - if shape changes, tests fail

### Layered Architecture

```
┌─────────────────────────────────────┐
│   Routes / Controllers              │  ← HTTP handling, validation
│   (endpoints live here)             │
├─────────────────────────────────────┤
│   Services / Use Cases              │  ← Business logic
│   (actual work happens here)        │
├─────────────────────────────────────┤
│   Repositories / DAL                │  ← Data access
│   (talks to database/APIs)          │
├─────────────────────────────────────┤
│   Models / Entities                 │  ← Data structures
└─────────────────────────────────────┘
```

**Key Insight**:
- **Endpoints** = the "what" (what can clients do?)
- **Services** = the "how" (how does it work?)
- **Repositories** = the "where" (where does data come from?)

### Other Patterns to Consider

| Pattern | When to Use | For This App |
|---------|-------------|--------------|
| **Layered** | Most apps, clear separation | Core architecture |
| **CQRS** | Read/write have different needs | Separate analyze vs create |
| **Event-Driven** | Async processing | Mix rendering in background |
| **Hexagonal** | Swappable externals | Swap Spotify for Deezer easily |

---

## 12. Recommended Project Structure

```
src/
├── api/                    # HTTP layer
│   ├── routes/
│   │   ├── tracks.py       # GET /tracks, POST /tracks/analyze
│   │   ├── mixes.py        # POST /mix, GET /mix/{id}
│   │   └── planner.py      # POST /plan (LLM planning)
│   └── schemas.py          # Request/Response shapes (Pydantic)
│
├── services/               # Business logic
│   ├── audio_analyzer.py   # librosa + allin1 wrapper
│   ├── compatibility.py    # Camelot wheel logic
│   ├── mix_engine.py       # pyCrossfade wrapper
│   ├── stem_separator.py   # SAM Audio / Demucs wrapper
│   └── llm_planner.py      # Claude/GPT integration
│
├── repositories/           # Data access
│   ├── track_repo.py       # SQLite/Postgres
│   └── spotify_client.py   # External API (metadata only)
│
├── domain/                 # Core models
│   ├── track.py
│   ├── mix.py
│   ├── segment.py          # Intro, chorus, etc.
│   └── transition.py
│
└── core/                   # Shared utilities
    ├── config.py
    ├── camelot.py          # Key compatibility
    └── exceptions.py
```

---

## 13. Full System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        LLM Agent                            │
│         "Why do these tracks mix well?"                     │
│         "Find me a track to follow this drop"               │
└─────────────────────────┬───────────────────────────────────┘
                          │
        ┌─────────────────┼─────────────────┐
        ▼                 ▼                 ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│   Search     │  │   Analysis   │  │   Mixing     │
│   Service    │  │   Service    │  │   Service    │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │                 │                 │
       ▼                 ▼                 ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ Spotify API  │  │ allin1       │  │ pyCrossfade  │
│ (metadata)   │  │ (structure)  │  │ (transitions)│
│ iTunes API   │  │ librosa      │  │ SAM Audio    │
│ (fallback)   │  │ (features)   │  │ (isolation)  │
└──────────────┘  └──────────────┘  └──────────────┘
```

---

## 14. Tech Stack Recommendation

### Core Dependencies
```
# Audio Processing
librosa>=0.10.0
pydub>=0.25.0
madmom>=0.16.0
soundfile>=0.12.0

# Structure Analysis
allin1  # pip install git+https://github.com/mir-aidj/all-in-one

# Stem Separation
demucs>=4.0.0
# sam-audio (when available via pip)

# Time Stretching
rubberband-cli  # System install
audiostretchy>=1.3.0

# DJ Transitions
pycrossfade  # Or build custom

# LLM Integration
anthropic>=0.20.0  # Claude API
# OR
openai>=1.0.0
langchain>=0.1.0

# Spotify (limited use - metadata only)
spotipy>=2.23.0

# Database
sqlite3  # Built-in
sqlalchemy>=2.0.0

# API Framework
fastapi>=0.100.0
pydantic>=2.0.0

# Background Tasks
celery>=5.0.0  # For async mix rendering
# OR
rq>=1.15.0
```

### System Requirements
- FFmpeg (audio format conversion)
- rubberband-cli (high-quality time stretching)
- libsndfile (audio file I/O)

---

## 15. Key Decisions Needed

### Audio Source Strategy
- [ ] **Local files only** - Most control, user provides library
- [ ] **YouTube matching** - Legal risk, quality issues
- [ ] **Licensed API partnership** - Best UX, requires business deal
- [ ] **CC-licensed music** - Safe, limited catalog

### LLM Provider
- [ ] **Claude API** - Best reasoning, function calling
- [ ] **GPT-4** - Good ecosystem, more examples
- [ ] **Local LLM** - Privacy, no API costs, less capable

### Real-time vs Batch
- [ ] **Batch mode** - Pre-plan and export mixes
- [ ] **Real-time** - Live DJ control, more complex

---

## 16. Implementation Phases

### Phase 1: Core Analysis Engine
1. Set up librosa + allin1 for audio analysis
2. Implement Camelot wheel compatibility logic
3. Build track database schema
4. Create CLI for testing analysis pipeline

### Phase 2: Mixing Engine
1. Integrate pyCrossfade for transitions
2. Add SAM Audio / Demucs for stem separation
3. Build transition quality scoring
4. Export mixed audio files

### Phase 3: LLM Integration
1. Define tool schemas for Claude/GPT
2. Implement "explain transition" logic
3. Build set planning agent
4. Add natural language track search

### Phase 4: Interface
1. Define API contracts (OpenAPI)
2. Build FastAPI backend
3. Add background job processing for mixes
4. Frontend (last!) - simple web UI

---

## 17. References

### Documentation
- [Spotify Web API](https://developer.spotify.com/documentation/web-api)
- [Librosa Documentation](https://librosa.org/doc/latest/index.html)
- [Spotipy Documentation](https://spotipy.readthedocs.io/)
- [allin1 Documentation](https://pypi.org/project/allin1/)

### Research Papers
- [Automatic DJ Transitions with GANs (ICASSP 2022)](https://arxiv.org/abs/2110.06525)
- [DJ AI: Playlist Alignment (Audio Mostly 2024)](https://dl.acm.org/doi/full/10.1145/3771594.3771640)
- [SAM Audio Paper](https://arxiv.org/abs/2512.18099)

### GitHub Projects
- [AI-MiniDJ](https://github.com/JohanesSetiawan/AI-MiniDJ)
- [DJtransGAN](https://github.com/ChenPaulYu/DJtransGAN)
- [pyCrossfade](https://github.com/oguzhan-yilmaz/pyCrossfade)
- [allin1](https://github.com/mir-aidj/all-in-one)
- [Demucs](https://github.com/facebookresearch/demucs)
- [SAM Audio](https://github.com/facebookresearch/sam-audio)
- [spotify-mcp](https://github.com/varunneal/spotify-mcp)
- [llm-dj](https://github.com/jqhoogland/llm-dj)
