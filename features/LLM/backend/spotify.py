"""
spotify.py - Single spotipy client for all Spotify API calls

This module handles ALL Spotify API interactions. No other module should
import spotipy directly. This prevents multiple clients and rate limit confusion.

Rate limits: ~180 requests/min with Client Credentials flow.
Frontend uses 300ms debounce to stay well under this.
"""

import os
from functools import lru_cache
from typing import Optional

from dotenv import load_dotenv
from spotipy import Spotify
from spotipy.oauth2 import SpotifyClientCredentials

load_dotenv()

# Single client instance
_client: Optional[Spotify] = None


def get_client() -> Spotify:
    """Get the singleton Spotify client."""
    global _client
    if _client is None:
        auth = SpotifyClientCredentials(
            client_id=os.getenv('SPOTIFY_CLIENT_ID'),
            client_secret=os.getenv('SPOTIFY_CLIENT_SECRET')
        )
        _client = Spotify(auth_manager=auth)
    return _client


def search_tracks(query: str, limit: int = 20) -> list[dict]:
    """
    Search Spotify for tracks.

    Returns list of track dicts with all metadata needed for download.
    """
    sp = get_client()
    results = sp.search(q=query, type='track', limit=limit)

    tracks = []
    for item in results.get('tracks', {}).get('items', []):
        album = item.get('album', {})
        artists = item.get('artists', [])

        track = {
            # Identity
            'spotify_id': item['id'],
            'url': item['external_urls'].get('spotify', ''),

            # Basic metadata
            'name': item['name'],
            'artist': artists[0]['name'] if artists else 'Unknown',
            'artists': [a['name'] for a in artists],
            'duration': item['duration_ms'] // 1000,
            'explicit': item.get('explicit', False),
            'preview_url': item.get('preview_url'),  # 30-second preview MP3

            # Album metadata
            'album': album.get('name', ''),
            'album_id': album.get('id'),
            'album_artist': album.get('artists', [{}])[0].get('name', ''),
            'cover_url': album.get('images', [{}])[0].get('url') if album.get('images') else None,
            'release_date': album.get('release_date', ''),
            'total_tracks': album.get('total_tracks', 1),

            # Track position
            'disc_number': item.get('disc_number', 1),
            'track_number': item.get('track_number', 1),

            # Extra (for ISRC matching)
            'isrc': item.get('external_ids', {}).get('isrc'),
        }
        tracks.append(track)

    return tracks


def get_track(spotify_id: str) -> Optional[dict]:
    """
    Get a single track by Spotify ID.

    Returns track dict or None if not found.
    """
    sp = get_client()
    try:
        item = sp.track(spotify_id)
    except Exception:
        return None

    album = item.get('album', {})
    artists = item.get('artists', [])

    return {
        'spotify_id': item['id'],
        'url': item['external_urls'].get('spotify', ''),
        'name': item['name'],
        'artist': artists[0]['name'] if artists else 'Unknown',
        'artists': [a['name'] for a in artists],
        'duration': item['duration_ms'] // 1000,
        'explicit': item.get('explicit', False),
        'album': album.get('name', ''),
        'album_id': album.get('id'),
        'album_artist': album.get('artists', [{}])[0].get('name', ''),
        'cover_url': album.get('images', [{}])[0].get('url') if album.get('images') else None,
        'release_date': album.get('release_date', ''),
        'total_tracks': album.get('total_tracks', 1),
        'disc_number': item.get('disc_number', 1),
        'track_number': item.get('track_number', 1),
        'isrc': item.get('external_ids', {}).get('isrc'),
    }
