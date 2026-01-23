#!/usr/bin/env python3
"""Test allin1 with GPU - shows progress bar."""

import os
os.environ["NATTEN_LOG_LEVEL"] = "error"

import warnings
warnings.filterwarnings("ignore", category=FutureWarning)

import time
import torch
from pathlib import Path

print(f"CUDA: {torch.cuda.is_available()}")
if torch.cuda.is_available():
    print(f"GPU: {torch.cuda.get_device_name(0)}")
print()

import allin1

SONGS_DIR = Path("/home/jut/projects/next-up/features/spotify-app/songs")
songs = sorted(SONGS_DIR.glob("*.mp3"))[:3]

for song in songs:
    size_mb = song.stat().st_size / 1024 / 1024
    print(f"\n{'='*60}")
    print(f"Analyzing: {song.name} ({size_mb:.1f} MB)")
    print('='*60)

    start = time.time()
    result = allin1.analyze(str(song), device="cuda")
    elapsed = time.time() - start

    print(f"\nDone in {elapsed:.1f}s")
    print(f"Segments: {len(result.segments)}")
    print(f"Downbeats: {len(result.downbeats)}")

print("\n" + "="*60)
print("All done!")
