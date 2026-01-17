# LLM DJ App - Preliminary Research

## Executive Summary

Building an LLM-powered DJ app requires navigating several technical and legal constraints. The biggest challenge is **Spotify's API restrictions** - you cannot download audio files and the Audio Features API is now deprecated for new apps. However, viable paths exist using alternative audio sources and Python DJ libraries.

---

## 1. Spotify API: Capabilities & Critical Limitations

### What Spotify API CAN Do
- **Playback control** (Premium required): play, pause, skip, seek, queue tracks
- **Playlist management**: create, modify, read playlists
- **Search**: find tracks by name, artist, album
- **User library access**: saved tracks, listening history

### What Spotify API CANNOT Do (Legally)
- **Download audio files** - Explicitly prohibited, "stream ripping" is against ToS
- **Audio Features API** - **DEPRECATED as of Nov 27, 2024** for new apps
  - Returns 403 errors unless your app had extended access before the cutoff
  - Tempo, key, energy, danceability, etc. are no longer accessible for new projects
- **Train ML models** - Spotify content explicitly cannot be used for AI training

### API Restriction Timeline
| Date | Change |
|------|--------|
| Nov 27, 2024 | Audio Features, Recommendations, Related Artists deprecated |
| May 15, 2025 | Extended access criteria tightened - mostly limited to personal use now |

### Sources
- [State of Spotify Web API Report 2025](https://spotify.leemartin.com/)
- [Spotify Extended Access Criteria Update](https://developer.spotify.com/blog/2025-04-15-updating-the-criteria-for-web-api-extended-access)
- [Why Spotify Has Restricted Its API Access](https://voclr.it/news/why-spotify-has-restricted-its-api-access-what-changed-and-why-it-matters-in-2026/)

---

## 2. Alternative Audio Sources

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

### Option D: Local Files
- User provides their own music library
- Full control, no API restrictions
- Most practical for a DJ app

---

## 3. Audio Feature Analysis (Replacing Spotify)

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

## 4. Python DJ Libraries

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
Most promising for your use case:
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

## 5. LLM Integration Patterns

### Existing Projects

| Project | Approach |
|---------|----------|
| [spotify-chat](https://github.com/trancethehuman/spotify-chat) | Natural language Spotify control via GPT |
| [spotify-mcp](https://github.com/varunneal/spotify-mcp) | MCP server for Claude/Cursor integration |
| [llm-dj](https://github.com/jqhoogland/llm-dj) | LLM-powered playlist curation |
| [LangChain Agents + Spotify](https://github.com/RamVegiraju/GenAI-Samples/blob/master/LangChain-Agents-Spotify/langchain-agents-spotify.ipynb) | Custom tools for Spotify API |

### Recommended Architecture
```
┌─────────────────────────────────────────────────────────┐
│                      LLM Agent                          │
│  (Claude/GPT with function calling)                     │
└─────────────────┬───────────────────────────────────────┘
                  │
    ┌─────────────┼─────────────┐
    ▼             ▼             ▼
┌────────┐  ┌──────────┐  ┌───────────┐
│ Search │  │ Planning │  │ Mixing    │
│ Tool   │  │ Tool     │  │ Tool      │
└────┬───┘  └────┬─────┘  └─────┬─────┘
     │           │              │
     ▼           ▼              ▼
┌────────┐  ┌──────────┐  ┌───────────┐
│Spotify │  │ Analysis │  │ pyCrossfade│
│Spotipy │  │ Librosa  │  │ + Audio   │
└────────┘  └──────────┘  └───────────┘
```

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
        "description": "Get BPM, key, energy of a track",
        "parameters": {"track_id": "string"}
    },
    {
        "name": "get_compatible_tracks",
        "description": "Find tracks compatible for mixing based on Camelot wheel",
        "parameters": {"track_id": "string", "energy_range": "float"}
    },
    {
        "name": "queue_transition",
        "description": "Queue a DJ transition between two tracks",
        "parameters": {"from_track": "string", "to_track": "string", "bars": "int"}
    },
    {
        "name": "execute_mix",
        "description": "Execute the queued transitions and export",
        "parameters": {"output_file": "string"}
    }
]
```

---

## 6. Harmonic Mixing & The Camelot Wheel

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

## 7. Transition Research & Datasets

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

### Crawling 1001Tracklists for Training Data
```python
# Concept: Extract track pairs that DJs actually play together
# Target variable: co-occurrence count (how often pair appears in setlists)
# Features: BPM diff, key compatibility, energy diff, genre match
```

### Sources
- [DJtransGAN GitHub](https://github.com/ChenPaulYu/DJtransGAN)
- [AI-MiniDJ GitHub](https://github.com/JohanesSetiawan/AI-MiniDJ)
- [Automatic DJ Transitions Paper](https://www.researchgate.net/publication/355229370_Automatic_DJ_Transitions_with_Differentiable_Audio_Effects_and_Generative_Adversarial_Networks)

---

## 8. Recommended Architecture

### Phase 1: Core DJ Engine (No LLM)
```
Local Audio Files
       │
       ▼
┌─────────────────┐
│ Audio Analyzer  │  ← librosa, madmom
│ (BPM, Key, etc) │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Track Database  │  ← SQLite with audio features
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Compatibility   │  ← Camelot wheel + energy matching
│ Engine          │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Mix Engine      │  ← pyCrossfade, rubberband
│ (Transitions)   │
└─────────────────┘
```

### Phase 2: Add LLM Planning
```
User: "Build me a high-energy techno set that starts mellow"
                    │
                    ▼
            ┌───────────────┐
            │   LLM Agent   │
            │  (Claude API) │
            └───────┬───────┘
                    │
    ┌───────────────┼───────────────┐
    ▼               ▼               ▼
┌────────┐    ┌──────────┐    ┌──────────┐
│ Search │    │ Analyze  │    │ Plan Set │
│ Tracks │    │ Compat.  │    │ Order    │
└────────┘    └──────────┘    └──────────┘
```

### Phase 3: Real-time DJ Control
- WebSocket connection for live control
- LLM responds to crowd energy descriptions
- Voice commands during live sets

---

## 9. Tech Stack Recommendation

### Core Dependencies
```
# Audio Processing
librosa>=0.10.0
pydub>=0.25.0
madmom>=0.16.0
soundfile>=0.12.0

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

# Spotify (limited use)
spotipy>=2.23.0

# Database
sqlite3  # Built-in
sqlalchemy>=2.0.0

# Web UI (optional)
fastapi>=0.100.0
websockets>=12.0
```

### System Requirements
- FFmpeg (audio format conversion)
- rubberband-cli (high-quality time stretching)
- libsndfile (audio file I/O)

---

## 10. Key Decisions Needed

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

## 11. Next Steps

1. **Prototype audio analysis pipeline** with librosa on local files
2. **Build Camelot compatibility engine**
3. **Test pyCrossfade** for transition quality
4. **Design LLM tool interface** for planning
5. **Crawl 1001Tracklists** for transition training data (optional ML)
6. **Build simple CLI** for proof of concept

---

## References

### Documentation
- [Spotify Web API](https://developer.spotify.com/documentation/web-api)
- [Librosa Documentation](https://librosa.org/doc/latest/index.html)
- [Spotipy Documentation](https://spotipy.readthedocs.io/)

### Research Papers
- [Automatic DJ Transitions with GANs (ICASSP 2022)](https://arxiv.org/abs/2110.06525)
- [DJ AI: Playlist Alignment (Audio Mostly 2024)](https://dl.acm.org/doi/full/10.1145/3771594.3771640)

### GitHub Projects
- [AI-MiniDJ](https://github.com/JohanesSetiawan/AI-MiniDJ)
- [DJtransGAN](https://github.com/ChenPaulYu/DJtransGAN)
- [pyCrossfade](https://github.com/oguzhan-yilmaz/pyCrossfade)
- [spotify-mcp](https://github.com/varunneal/spotify-mcp)
- [llm-dj](https://github.com/jqhoogland/llm-dj)
