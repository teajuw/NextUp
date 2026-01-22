"""YouTube search and download using yt-dlp."""

import asyncio
import re
import time
from pathlib import Path
from typing import Optional

import yt_dlp


# Delay between downloads to avoid throttling
DOWNLOAD_DELAY = 4  # seconds


def normalize_title(title: str) -> str:
    """Normalize title for comparison."""
    # Remove common suffixes and clean up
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
    Calculate how confident we are this YouTube result matches our track.

    Returns:
        (confidence_level, score) where confidence_level is "high", "low", or "failed"
    """
    score = 0.0

    # Get result info
    result_title = normalize_title(result.get('title', ''))
    result_channel = normalize_title(result.get('channel', '') or result.get('uploader', ''))
    result_duration = result.get('duration', 0)  # seconds

    # Normalize our track info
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
        # Official channel bonus
        if 'official' in result_channel or 'vevo' in result_channel.lower():
            score += 5
    elif norm_artist in result_title:
        score += 15

    # Duration matching (0-30 points)
    if expected_duration_ms and result_duration:
        expected_sec = expected_duration_ms / 1000
        duration_diff = abs(result_duration - expected_sec)

        if duration_diff < 5:  # Within 5 seconds
            score += 30
        elif duration_diff < 15:  # Within 15 seconds
            score += 20
        elif duration_diff < 30:  # Within 30 seconds
            score += 10
        # Longer than expected is worse (might be extended mix)
        if result_duration > expected_sec + 60:
            score -= 15

    # Determine confidence level
    if score >= 60:
        return "high", score
    elif score >= 35:
        return "low", score
    else:
        return "failed", score


def search_youtube(query: str, max_results: int = 5) -> list[dict]:
    """
    Search YouTube for videos matching query.

    Returns list of {id, title, channel, duration, url}
    """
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
    """
    Search YouTube and find best matching video for a track.

    Returns:
        dict with {id, title, confidence, score} or None if no match
    """
    # Try different search queries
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

            # If we found a high confidence match, stop searching
            if confidence == "high":
                return best_match

        # Small delay between search queries
        time.sleep(0.5)

    return best_match


def download_audio(
    youtube_id: str,
    output_path: Path,
    progress_callback=None
) -> bool:
    """
    Download audio from YouTube video.

    Args:
        youtube_id: YouTube video ID
        output_path: Path where to save the MP3
        progress_callback: Optional callable(status: str) for updates

    Returns:
        True if successful, False otherwise
    """
    def update(status: str):
        if progress_callback:
            progress_callback(status)

    url = f"https://www.youtube.com/watch?v={youtube_id}"

    # Ensure parent directory exists
    output_path.parent.mkdir(parents=True, exist_ok=True)

    # Remove extension from output path (yt-dlp adds it)
    output_template = str(output_path.with_suffix(''))

    ydl_opts = {
        'format': 'bestaudio/best',
        'postprocessors': [{
            'key': 'FFmpegExtractAudio',
            'preferredcodec': 'mp3',
            'preferredquality': '192',
        }],
        'outtmpl': output_template,
        'quiet': True,
        'no_warnings': True,
    }

    try:
        update("Downloading")
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            ydl.download([url])

        # Verify file exists
        if output_path.exists():
            update("Download complete")
            return True
        else:
            update("Download failed - file not found")
            return False

    except Exception as e:
        update(f"Download error: {e}")
        return False


async def search_and_download(
    track_name: str,
    artist_name: str,
    duration_ms: int,
    spotify_id: str,
    songs_dir: Path,
    progress_callback=None
) -> dict:
    """
    Full pipeline: search YouTube, find best match, download audio.

    Args:
        track_name: Track name from Spotify
        artist_name: Artist name from Spotify
        duration_ms: Track duration in milliseconds
        spotify_id: Spotify track ID (used for filename)
        songs_dir: Directory to save downloaded files
        progress_callback: Optional callable(status: str) for updates

    Returns:
        dict with {success, youtube_id, confidence, filepath, error}
    """
    def update(status: str):
        if progress_callback:
            progress_callback(status)

    try:
        # Search for best match
        update("Searching YouTube")
        match = await asyncio.to_thread(
            find_best_match, track_name, artist_name, duration_ms
        )

        if not match:
            return {
                "success": False,
                "youtube_id": None,
                "confidence": "failed",
                "filepath": None,
                "error": "No YouTube match found",
            }

        if match['confidence'] == "failed":
            return {
                "success": False,
                "youtube_id": match['id'],
                "confidence": "failed",
                "filepath": None,
                "error": f"Match confidence too low (score: {match['score']})",
            }

        # Download the audio
        output_path = songs_dir / f"{spotify_id}.mp3"
        update(f"Downloading ({match['confidence']} confidence)")

        # Add delay before download to avoid throttling
        await asyncio.sleep(DOWNLOAD_DELAY)

        success = await asyncio.to_thread(
            download_audio, match['id'], output_path, update
        )

        if success:
            return {
                "success": True,
                "youtube_id": match['id'],
                "confidence": match['confidence'],
                "filepath": str(output_path),
                "error": None,
            }
        else:
            return {
                "success": False,
                "youtube_id": match['id'],
                "confidence": match['confidence'],
                "filepath": None,
                "error": "Download failed",
            }

    except Exception as e:
        return {
            "success": False,
            "youtube_id": None,
            "confidence": "failed",
            "filepath": None,
            "error": str(e),
        }
