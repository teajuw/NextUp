"""Spotify API client for fetching track/playlist metadata."""

import os
import base64
from typing import Optional

import httpx

SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token"
SPOTIFY_API_URL = "https://api.spotify.com/v1"


class SpotifyClient:
    """
    Spotify API client using Client Credentials flow.

    No user login required - just fetches public data.
    """

    def __init__(self, client_id: str = None, client_secret: str = None):
        self.client_id = client_id or os.getenv("SPOTIFY_CLIENT_ID")
        self.client_secret = client_secret or os.getenv("SPOTIFY_CLIENT_SECRET")
        self._access_token: Optional[str] = None

    async def _get_token(self) -> str:
        """Get access token using Client Credentials flow."""
        if self._access_token:
            return self._access_token

        credentials = f"{self.client_id}:{self.client_secret}"
        auth_header = base64.b64encode(credentials.encode()).decode()

        async with httpx.AsyncClient() as client:
            response = await client.post(
                SPOTIFY_TOKEN_URL,
                headers={
                    "Authorization": f"Basic {auth_header}",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                data={"grant_type": "client_credentials"},
            )
            response.raise_for_status()
            data = response.json()
            self._access_token = data["access_token"]
            return self._access_token

    async def _request(self, endpoint: str) -> dict:
        """Make authenticated request to Spotify API."""
        token = await self._get_token()
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{SPOTIFY_API_URL}{endpoint}",
                headers={"Authorization": f"Bearer {token}"},
            )
            response.raise_for_status()
            return response.json()

    def _parse_track(self, track: dict) -> dict:
        """Parse Spotify track into our format."""
        artists = track.get("artists", [])
        album = track.get("album", {})
        images = album.get("images", [])

        return {
            "spotify_id": track["id"],
            "name": track["name"],
            "artist": artists[0]["name"] if artists else "Unknown",
            "artists": [a["name"] for a in artists],
            "album": album.get("name", ""),
            "duration_ms": track.get("duration_ms", 0),
            "cover_url": images[0]["url"] if images else None,
            "preview_url": track.get("preview_url"),
            "release_date": album.get("release_date", ""),
            "spotify_url": track.get("external_urls", {}).get("spotify", ""),
        }

    async def get_track(self, track_id: str) -> dict:
        """Get single track by ID."""
        # Handle full URL or just ID
        if "spotify.com" in track_id:
            track_id = track_id.split("/")[-1].split("?")[0]

        data = await self._request(f"/tracks/{track_id}")
        return self._parse_track(data)

    async def get_playlist(self, playlist_id: str) -> dict:
        """Get playlist with all tracks."""
        # Handle full URL or just ID
        if "spotify.com" in playlist_id:
            playlist_id = playlist_id.split("/")[-1].split("?")[0]

        data = await self._request(f"/playlists/{playlist_id}")

        tracks = []
        for item in data.get("tracks", {}).get("items", []):
            track = item.get("track")
            if track and track.get("id"):  # Skip local files
                tracks.append(self._parse_track(track))

        return {
            "id": data["id"],
            "name": data["name"],
            "description": data.get("description", ""),
            "owner": data.get("owner", {}).get("display_name", ""),
            "cover_url": data.get("images", [{}])[0].get("url"),
            "tracks": tracks,
            "total": len(tracks),
        }

    async def search_tracks(self, query: str, limit: int = 10) -> list[dict]:
        """Search for tracks."""
        data = await self._request(f"/search?q={query}&type=track&limit={limit}")
        tracks = data.get("tracks", {}).get("items", [])
        return [self._parse_track(t) for t in tracks]
