"""YouTube search and download using yt-dlp."""

import re
import time
from pathlib import Path
from typing import Optional

import yt_dlp


def normalize_title(title: str) -> str:
    """Normalize title for comparison."""
    title = title.lower()
    # Remove things in parentheses/brackets
    title = re.sub(r'\([^)]*\)', '', title)
    title = re.sub(r'\[[^\]]*\]', '', title)
    # Remove common suffixes
    suffixes = ['official', 'video', 'audio', 'lyrics', 'lyric', 'hd', 'hq',
                'official video', 'official audio', 'music video', 'mv']
    for suffix in suffixes:
        title = title.replace(suffix, '')
    # Remove punctuation and extra spaces
    title = re.sub(r'[^\w\s]', '', title)
    title = re.sub(r'\s+', ' ', title).strip()
    return title


def calculate_match_confidence(
    result: dict,
    track_name: str,
    artist_name: str,
    expected_duration_ms: int
) -> tuple[str, float]:
    """
    Calculate confidence that YouTube result matches the track.

    Returns:
        (confidence_level, score) - "high", "low", or "failed"
    """
    score = 0.0

    result_title = normalize_title(result.get('title', ''))
    result_channel = normalize_title(result.get('channel', '') or result.get('uploader', ''))
    result_duration = result.get('duration', 0)

    norm_track = normalize_title(track_name)
    norm_artist = normalize_title(artist_name)

    # Title matching (0-40 points)
    if norm_track in result_title:
        score += 30
        if norm_artist in result_title:
            score += 10
    elif any(word in result_title for word in norm_track.split() if len(word) > 3):
        score += 15

    # Artist matching (0-30 points)
    if norm_artist in result_channel:
        score += 25
        if 'official' in result_channel or 'vevo' in result_channel.lower():
            score += 5
    elif norm_artist in result_title:
        score += 15

    # Duration matching (0-30 points)
    if expected_duration_ms and result_duration:
        expected_sec = expected_duration_ms / 1000
        duration_diff = abs(result_duration - expected_sec)

        if duration_diff < 5:
            score += 30
        elif duration_diff < 15:
            score += 20
        elif duration_diff < 30:
            score += 10
        if result_duration > expected_sec + 60:
            score -= 15

    if score >= 60:
        return "high", score
    elif score >= 35:
        return "low", score
    else:
        return "failed", score


def search_youtube(query: str, max_results: int = 5) -> list[dict]:
    """Search YouTube for videos matching query."""
    ydl_opts = {
        'quiet': True,
        'no_warnings': True,
        'extract_flat': True,
        'default_search': 'ytsearch',
    }

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        try:
            results = ydl.extract_info(f"ytsearch{max_results}:{query}", download=False)
            if not results or 'entries' not in results:
                return []

            videos = []
            for entry in results['entries']:
                if entry:
                    videos.append({
                        'id': entry.get('id'),
                        'title': entry.get('title'),
                        'channel': entry.get('channel') or entry.get('uploader'),
                        'duration': entry.get('duration'),
                        'url': f"https://www.youtube.com/watch?v={entry.get('id')}",
                    })
            return videos

        except Exception as e:
            print(f"YouTube search error: {e}")
            return []


def find_best_match(
    track_name: str,
    artist_name: str,
    duration_ms: int
) -> Optional[dict]:
    """Search YouTube and find best matching video for a track."""
    queries = [
        f"{artist_name} - {track_name}",
        f"{artist_name} {track_name} official audio",
        f"{track_name} {artist_name}",
    ]

    best_match = None
    best_score = 0

    for query in queries:
        results = search_youtube(query, max_results=3)

        for result in results:
            confidence, score = calculate_match_confidence(
                result, track_name, artist_name, duration_ms
            )

            if score > best_score:
                best_score = score
                best_match = {
                    'id': result['id'],
                    'title': result['title'],
                    'channel': result['channel'],
                    'duration': result['duration'],
                    'url': result['url'],
                    'confidence': confidence,
                    'score': score,
                }

            if confidence == "high":
                return best_match

        time.sleep(0.5)

    return best_match


def download_audio(
    youtube_id: str,
    output_path: Path,
    quality: str = "192"
) -> bool:
    """
    Download audio from YouTube video.

    Args:
        youtube_id: YouTube video ID
        output_path: Path where to save the MP3
        quality: Audio quality (128, 192, 320)

    Returns:
        True if successful
    """
    url = f"https://www.youtube.com/watch?v={youtube_id}"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    # yt-dlp adds the extension, so we remove it
    output_template = str(output_path.with_suffix(''))

    ydl_opts = {
        'format': 'bestaudio/best',
        'postprocessors': [{
            'key': 'FFmpegExtractAudio',
            'preferredcodec': 'mp3',
            'preferredquality': quality,
        }],
        'outtmpl': output_template,
        'quiet': True,
        'no_warnings': True,
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([url])
        return output_path.exists()
    except Exception as e:
        print(f"Download error: {e}")
        return False
