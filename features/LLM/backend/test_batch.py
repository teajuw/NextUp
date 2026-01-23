#!/usr/bin/env python3
"""Test batch analysis with timing."""

import os
os.environ["NATTEN_LOG_LEVEL"] = "error"

import warnings
warnings.filterwarnings("ignore", category=FutureWarning)

import requests
import time
from pathlib import Path

API_URL = "http://127.0.0.1:8000/analyze"
SONGS_DIR = Path("/home/jut/projects/next-up/features/spotify-app/songs")

# Get first 10 songs
songs = sorted(SONGS_DIR.glob("*.mp3"))[:10]

print(f"Testing {len(songs)} songs (GPU accelerated)...\n")
print("-" * 60)

total_time = 0
fresh_count = 0

for i, song in enumerate(songs, 1):
    size_mb = song.stat().st_size / 1024 / 1024
    print(f"\n[{i}/{len(songs)}] {song.name} ({size_mb:.1f} MB)")

    start = time.time()
    with open(song, "rb") as f:
        resp = requests.post(API_URL, files={"file": (song.name, f, "audio/mpeg")})
    elapsed = time.time() - start

    if resp.status_code == 200:
        data = resp.json()
        cached = "CACHED" if data.get("cached") else "FRESH"
        analysis_time = data.get("analysis_time", 0)

        if not data.get("cached"):
            total_time += analysis_time
            fresh_count += 1

        print(f"  Status: {cached}")
        print(f"  Request time: {elapsed:.1f}s")
        if not data.get("cached"):
            print(f"  Analysis time: {analysis_time:.1f}s")
        print(f"  BPM: essentia={data['bpm']['essentia']}, allin1={data['bpm']['allin1']}")
        print(f"  Key: {data['key']} {data['mode']} ({data['camelot']})")
        print(f"  Segments: {len(data['structure'])}, Beats: {len(data['beats'])}")
        print(f"  Duration: {data['duration']:.1f}s")
    else:
        print(f"  ERROR: {resp.status_code} - {resp.text[:100]}")

print("\n" + "-" * 60)
if fresh_count > 0:
    print(f"Average analysis time: {total_time / fresh_count:.1f}s per track")
print(f"Total fresh analyses: {fresh_count}")
print("Done!")
