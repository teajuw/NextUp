// API client for backend

const API_BASE = 'http://127.0.0.1:8000';

export async function login(): Promise<void> {
  window.location.href = `${API_BASE}/login`;
}

export async function getUser(userId: string) {
  const res = await fetch(`${API_BASE}/me?user_id=${userId}`);
  if (!res.ok) throw new Error('Failed to get user');
  return res.json();
}

export async function getPlaylists(userId: string) {
  const res = await fetch(`${API_BASE}/playlists?user_id=${userId}`);
  if (!res.ok) throw new Error('Failed to get playlists');
  return res.json();
}

export async function getPlaylistTracks(playlistId: string, userId: string) {
  const res = await fetch(`${API_BASE}/playlists/${playlistId}/tracks?user_id=${userId}`);
  if (!res.ok) throw new Error('Failed to get playlist tracks');
  return res.json();
}

export async function searchSpotifyTracks(query: string, userId: string, limit: number = 20) {
  const res = await fetch(`${API_BASE}/search?q=${encodeURIComponent(query)}&user_id=${userId}&limit=${limit}`);
  if (!res.ok) throw new Error('Failed to search tracks');
  return res.json();
}

export async function getAnalyzedTracks() {
  const res = await fetch(`${API_BASE}/tracks`);
  if (!res.ok) throw new Error('Failed to get tracks');
  return res.json();
}

export async function getTrack(spotifyId: string) {
  const res = await fetch(`${API_BASE}/tracks/${spotifyId}`);
  if (!res.ok) throw new Error('Failed to get track');
  return res.json();
}

export async function getStats() {
  const res = await fetch(`${API_BASE}/stats`);
  if (!res.ok) throw new Error('Failed to get stats');
  return res.json();
}

export async function importTracks(userId: string, tracks: any[]) {
  const res = await fetch(`${API_BASE}/import/tracks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: userId, tracks }),
  });
  if (!res.ok) throw new Error('Failed to start import');
  return res.json();
}

export async function reanalyzeTrack(spotifyId: string, userId: string) {
  const res = await fetch(`${API_BASE}/tracks/${spotifyId}/reanalyze?user_id=${userId}`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error('Failed to re-analyze track');
  return res.json();
}

export async function getAnalysisStatus() {
  const res = await fetch(`${API_BASE}/dev/analysis-status`);
  if (!res.ok) throw new Error('Failed to get analysis status');
  return res.json();
}

export function subscribeToImport(
  sessionId: string,
  onEvent: (event: any) => void,
  onError: (error: Error) => void
): () => void {
  const eventSource = new EventSource(`${API_BASE}/import/${sessionId}/stream`);

  eventSource.onmessage = (e) => {
    try {
      const event = JSON.parse(e.data);
      onEvent(event);
      if (event.type === 'complete' || event.type === 'error') {
        eventSource.close();
      }
    } catch (err) {
      onError(err as Error);
    }
  };

  eventSource.onerror = () => {
    onError(new Error('SSE connection error'));
    eventSource.close();
  };

  return () => eventSource.close();
}
