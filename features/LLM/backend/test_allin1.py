#!/usr/bin/env python3
"""Test allin1 structure analysis directly."""

import os
os.environ["NATTEN_LOG_LEVEL"] = "error"

import warnings
warnings.filterwarnings("ignore", category=FutureWarning)

import allin1

filepath = "/home/jut/projects/next-up/features/spotify-app/songs/5AyL2kgLtTWEu3qO3B9SqK.mp3"

print(f"Analyzing: {filepath}")
print("(First run downloads ~500MB of models, be patient...)\n")

result = allin1.analyze(filepath)

# Print what we got
print(f"\nResult type: {type(result)}")
print(f"Available attributes: {[a for a in dir(result) if not a.startswith('_')]}")
print(f"\nSegments:")
for seg in result.segments:
    print(f"  {seg.start:6.2f}s - {seg.end:6.2f}s : {seg.label}")

print(f"\nDownbeats: {len(result.downbeats)} found")
print(f"Beats: {len(result.beats)} found")
