"""Spotify OAuth authentication."""

import os
import base64
import httpx
from datetime import datetime, timedelta
from urllib.parse import urlencode

# Spotify OAuth endpoints
SPOTIFY_AUTH_URL = "https://accounts.spotify.com/authorize"
SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token"
SPOTIFY_API_URL = "https://api.spotify.com/v1"

# Required scopes for our app
SCOPES = [
    "user-read-private",        # Read user profile (Premium check)
    "user-read-email",          # Read user email
    "playlist-read-private",    # Read private playlists
    "playlist-read-collaborative",  # Read collaborative playlists
    "playlist-modify-public",   # Create/modify public playlists
    "playlist-modify-private",  # Create/modify private playlists
    "streaming",                # Web Playback SDK
    "user-library-read",        # Read Liked Songs
]


class SpotifyAuth:
    """Handle Spotify OAuth flow."""

    def __init__(self, client_id: str, client_secret: str, redirect_uri: str):
        self.client_id = client_id
        self.client_secret = client_secret
        self.redirect_uri = redirect_uri

    def get_auth_url(self, state: str = None) -> str:
        """Generate Spotify authorization URL."""
        params = {
            "client_id": self.client_id,
            "response_type": "code",
            "redirect_uri": self.redirect_uri,
            "scope": " ".join(SCOPES),
        }
        if state:
            params["state"] = state
        return f"{SPOTIFY_AUTH_URL}?{urlencode(params)}"

    def _get_auth_header(self) -> str:
        """Get base64 encoded client credentials."""
        credentials = f"{self.client_id}:{self.client_secret}"
        return base64.b64encode(credentials.encode()).decode()

    async def exchange_code(self, code: str) -> dict:
        """Exchange authorization code for tokens."""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                SPOTIFY_TOKEN_URL,
                headers={
                    "Authorization": f"Basic {self._get_auth_header()}",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "redirect_uri": self.redirect_uri,
                },
            )
            response.raise_for_status()
            return response.json()

    async def refresh_token(self, refresh_token: str) -> dict:
        """Refresh access token."""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                SPOTIFY_TOKEN_URL,
                headers={
                    "Authorization": f"Basic {self._get_auth_header()}",
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                data={
                    "grant_type": "refresh_token",
                    "refresh_token": refresh_token,
                },
            )
            response.raise_for_status()
            return response.json()

    async def get_current_user(self, access_token: str) -> dict:
        """Get current user's profile."""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{SPOTIFY_API_URL}/me",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            response.raise_for_status()
            return response.json()

    async def get_user_playlists(self, access_token: str, limit: int = 50) -> list:
        """Get user's playlists."""
        playlists = []
        url = f"{SPOTIFY_API_URL}/me/playlists?limit={limit}"

        async with httpx.AsyncClient() as client:
            while url:
                response = await client.get(
                    url,
                    headers={"Authorization": f"Bearer {access_token}"},
                )
                response.raise_for_status()
                data = response.json()
                playlists.extend(data["items"])
                url = data.get("next")

        return playlists

    async def get_playlist_tracks(self, access_token: str, playlist_id: str) -> list:
        """Get all tracks from a playlist."""
        tracks = []
        url = f"{SPOTIFY_API_URL}/playlists/{playlist_id}/tracks?limit=100"

        async with httpx.AsyncClient() as client:
            while url:
                response = await client.get(
                    url,
                    headers={"Authorization": f"Bearer {access_token}"},
                )
                response.raise_for_status()
                data = response.json()
                tracks.extend(data["items"])
                url = data.get("next")

        return tracks

    async def get_liked_songs(self, access_token: str) -> list:
        """Get user's Liked Songs."""
        tracks = []
        url = f"{SPOTIFY_API_URL}/me/tracks?limit=50"

        async with httpx.AsyncClient() as client:
            while url:
                response = await client.get(
                    url,
                    headers={"Authorization": f"Bearer {access_token}"},
                )
                response.raise_for_status()
                data = response.json()
                tracks.extend(data["items"])
                url = data.get("next")

        return tracks

    async def get_artist(self, access_token: str, artist_id: str) -> dict:
        """Get artist details (for genre)."""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{SPOTIFY_API_URL}/artists/{artist_id}",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            response.raise_for_status()
            return response.json()

    async def search_tracks(self, access_token: str, query: str, limit: int = 20) -> list:
        """Search for tracks on Spotify."""
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{SPOTIFY_API_URL}/search",
                params={
                    "q": query,
                    "type": "track",
                    "limit": limit,
                },
                headers={"Authorization": f"Bearer {access_token}"},
            )
            response.raise_for_status()
            data = response.json()
            return data.get("tracks", {}).get("items", [])


def get_token_expiry(expires_in: int) -> datetime:
    """Calculate token expiry datetime."""
    return datetime.utcnow() + timedelta(seconds=expires_in)


def is_token_expired(expires_at: datetime) -> bool:
    """Check if token is expired (with 5 min buffer)."""
    return datetime.utcnow() >= (expires_at - timedelta(minutes=5))
