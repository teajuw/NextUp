"""
youtube.py - YouTube search via yt-dlp

Finds the best YouTube match for a track without downloading.
No API key needed - uses public YouTube search.
"""

import yt_dlp
from typing import Optional


def search_video(artist: str, title: str, duration_hint: int = 0) -> Optional[str]:
    """
    Search YouTube for a track and return the best match URL.

    Args:
        artist: Artist name
        title: Track title
        duration_hint: Expected duration in seconds (for filtering)

    Returns:
        YouTube URL or None if no good match found
    """
    query = f"{artist} - {title} audio"

    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'extract_flat': True,  # Don't download, just get info
        'default_search': 'ytsearch5',  # Get top 5 results
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            results = ydl.extract_info(f"ytsearch5:{query}", download=False)

            if not results or 'entries' not in results:
                return None

            entries = results['entries']
            if not entries:
                return None

            # If we have a duration hint, try to find a close match
            if duration_hint > 0:
                for entry in entries:
                    if entry and 'duration' in entry:
                        diff = abs(entry['duration'] - duration_hint)
                        # Within 10 seconds is a good match
                        if diff <= 10:
                            return f"https://youtube.com/watch?v={entry['id']}"

            # Otherwise return first result
            first = entries[0]
            if first and 'id' in first:
                return f"https://youtube.com/watch?v={first['id']}"

            return None

    except Exception as e:
        print(f"YouTube search error: {e}")
        return None


def validate_url(url: str) -> bool:
    """Check if a YouTube URL is valid and accessible."""
    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'extract_flat': True,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            return info is not None and 'id' in info
    except Exception:
        return False
