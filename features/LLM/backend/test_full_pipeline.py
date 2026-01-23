#!/usr/bin/env python3
"""Test the complete Phase 1 analysis pipeline."""

import os
os.environ["NATTEN_LOG_LEVEL"] = "error"

import warnings
warnings.filterwarnings("ignore", category=FutureWarning)

import requests
import json
from pathlib import Path

API_URL = "http://127.0.0.1:8000/analyze"
SONGS_DIR = Path("/home/jut/projects/next-up/features/spotify-app/songs")

# Get first song
songs = sorted(SONGS_DIR.glob("*.mp3"))[:1]

if not songs:
    print("No songs found!")
    exit(1)

song = songs[0]
print(f"Testing full pipeline on: {song.name}")
print(f"File size: {song.stat().st_size / 1024 / 1024:.1f} MB")
print("=" * 70)

with open(song, "rb") as f:
    resp = requests.post(API_URL, files={"file": (song.name, f, "audio/mpeg")})

if resp.status_code != 200:
    print(f"ERROR: {resp.status_code}")
    print(resp.text)
    exit(1)

data = resp.json()

print(f"\n{'='*70}")
print("TRACK ANALYSIS RESULT")
print(f"{'='*70}")

print(f"\n--- BASIC INFO ---")
print(f"Filename:  {data['filename']}")
print(f"Duration:  {data['duration']:.1f}s")
print(f"Cached:    {data['cached']}")
print(f"Analysis:  {data['analysis_time']:.1f}s")

print(f"\n--- BPM & KEY ---")
print(f"BPM:       {data['bpm']['allin1']:.1f} (allin1), {data['bpm']['essentia']:.1f} (essentia)")
print(f"Key:       {data['key']} {data['mode']} ({data['camelot']})")
print(f"Key Conf:  {data['key_confidence']:.2f}")

print(f"\n--- GENRES ---")
for g in data.get('genres', []):
    print(f"  {g['label']}: {g['confidence']:.2f}")

print(f"\n--- STRUCTURE ({len(data['structure'])} segments) ---")
for seg in data['structure']:
    energy_str = ""
    if seg.get('energy'):
        e = seg['energy']
        flags = ", ".join(e['flags']) if e['flags'] else "-"
        energy_str = f"| V:{e['vocals']:.2f} D:{e['drums']:.2f} B:{e['bass']:.2f} O:{e['other']:.2f} | {flags}"

    vocal_str = ""
    if seg.get('vocal_type'):
        vocals = [f"{v['label']}({v['confidence']:.2f})" for v in seg['vocal_type'][:2]]
        vocal_str = f"| {', '.join(vocals)}"

    print(f"  [{seg['label']:8}] {seg['start']:6.1f}s - {seg['end']:6.1f}s {energy_str} {vocal_str}")

print(f"\n--- BEATS ---")
print(f"Total beats: {len(data['beats'])}")
print(f"Downbeats:   {len(data['downbeats'])}")
if data['beats']:
    print(f"First 8:     {data['beats'][:8]}")

print(f"\n--- STEMS ---")
if data.get('stems'):
    print(f"Directory: {data['stems']['directory']}")
    print(f"  - vocals: {Path(data['stems']['vocals']).name}")
    print(f"  - drums:  {Path(data['stems']['drums']).name}")
    print(f"  - bass:   {Path(data['stems']['bass']).name}")
    print(f"  - other:  {Path(data['stems']['other']).name}")
else:
    print("  (not available)")

print(f"\n--- INSTRUMENTS (from 'other' stem) ---")
# Instruments are on first segment
if data['structure'] and data['structure'][0].get('instruments'):
    for inst in data['structure'][0]['instruments']:
        print(f"  {inst['label']}: {inst['confidence']:.2f}")
else:
    print("  (none detected)")

print(f"\n{'='*70}")
print("PIPELINE TEST COMPLETE")
print(f"{'='*70}")
