import { useState, useEffect, useMemo } from 'react';
import type { SpotifyPlaylist, SpotifyTrack, AnalyzedTrack, ImportProgress, Stats } from '../types';
import { getPlaylists, getPlaylistTracks, getAnalyzedTracks, getStats, importTracks, subscribeToImport, searchSpotifyTracks } from '../api';
import { Waveform } from './Waveform';

interface ImportTabProps {
  userId: string;
  onSelectTrack: (track: AnalyzedTrack) => void;
}

type ImportMode = 'playlist' | 'track';
type PlaylistSort = 'name' | 'tracks' | 'owner';
type LibrarySort = 'name' | 'artist' | 'bpm' | 'key';
type SortDirection = 'asc' | 'desc';

// Camelot sort order (for harmonic mixing sequence)
const CAMELOT_ORDER: Record<string, number> = {
  '1A': 0, '1B': 1, '2A': 2, '2B': 3, '3A': 4, '3B': 5,
  '4A': 6, '4B': 7, '5A': 8, '5B': 9, '6A': 10, '6B': 11,
  '7A': 12, '7B': 13, '8A': 14, '8B': 15, '9A': 16, '9B': 17,
  '10A': 18, '10B': 19, '11A': 20, '11B': 21, '12A': 22, '12B': 23,
};

export function ImportTab({ userId, onSelectTrack }: ImportTabProps) {
  // Import mode
  const [importMode, setImportMode] = useState<ImportMode>('playlist');

  // Playlist mode state
  const [playlists, setPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<SpotifyPlaylist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<SpotifyTrack[]>([]);
  const [loadingPlaylists, setLoadingPlaylists] = useState(false);
  const [loadingTracks, setLoadingTracks] = useState(false);
  const [playlistSort, setPlaylistSort] = useState<PlaylistSort>('name');
  const [playlistSearch, setPlaylistSearch] = useState('');

  // Track search mode state
  const [trackSearch, setTrackSearch] = useState('');
  const [searchResults, setSearchResults] = useState<SpotifyTrack[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [selectedTracks, setSelectedTracks] = useState<Set<string>>(new Set());

  // Library state
  const [analyzedTracks, setAnalyzedTracks] = useState<AnalyzedTrack[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [librarySearch, setLibrarySearch] = useState('');
  const [artistFilter, setArtistFilter] = useState('');
  const [librarySort, setLibrarySort] = useState<LibrarySort>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Import state
  const [importing, setImporting] = useState(false);
  const [importLog, setImportLog] = useState<ImportProgress[]>([]);

  // Refresh playlists
  const refreshPlaylists = async () => {
    setLoadingPlaylists(true);
    try {
      const data = await getPlaylists(userId);
      setPlaylists(data);
    } catch (err) {
      console.error('Failed to refresh playlists:', err);
    }
    setLoadingPlaylists(false);
  };

  // Load initial data
  useEffect(() => {
    refreshPlaylists();
    getAnalyzedTracks().then(setAnalyzedTracks).catch(console.error);
    getStats().then(setStats).catch(console.error);
  }, [userId]);

  // Load playlist tracks when selected
  useEffect(() => {
    if (!selectedPlaylist) {
      setPlaylistTracks([]);
      return;
    }
    setLoadingTracks(true);
    getPlaylistTracks(selectedPlaylist.id, userId)
      .then(setPlaylistTracks)
      .catch(console.error)
      .finally(() => setLoadingTracks(false));
  }, [selectedPlaylist, userId]);

  // Search Spotify tracks (debounced)
  useEffect(() => {
    if (importMode !== 'track' || trackSearch.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const results = await searchSpotifyTracks(trackSearch, userId);
        setSearchResults(results);
      } catch (err) {
        console.error('Search failed:', err);
      }
      setSearchLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [trackSearch, userId, importMode]);

  // Sort and filter playlists
  const sortedPlaylists = useMemo(() => {
    let filtered = playlists.filter(p =>
      p.name.toLowerCase().includes(playlistSearch.toLowerCase()) ||
      p.owner.toLowerCase().includes(playlistSearch.toLowerCase())
    );

    return filtered.sort((a, b) => {
      switch (playlistSort) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'tracks':
          return b.track_count - a.track_count;
        case 'owner':
          return a.owner.localeCompare(b.owner);
        default:
          return 0;
      }
    });
  }, [playlists, playlistSort, playlistSearch]);

  // Get unique artists for filter
  const artists = useMemo(() =>
    [...new Set(analyzedTracks.map(t => t.artist))].sort(),
    [analyzedTracks]
  );

  // Filter and sort library tracks
  const filteredTracks = useMemo(() => {
    let filtered = analyzedTracks.filter(track => {
      if (librarySearch && !track.name.toLowerCase().includes(librarySearch.toLowerCase()) &&
          !track.artist.toLowerCase().includes(librarySearch.toLowerCase())) {
        return false;
      }
      if (artistFilter && track.artist !== artistFilter) {
        return false;
      }
      return true;
    });

    // Sort
    const dir = sortDirection === 'asc' ? 1 : -1;
    return filtered.sort((a, b) => {
      switch (librarySort) {
        case 'name':
          return dir * a.name.localeCompare(b.name);
        case 'artist':
          return dir * a.artist.localeCompare(b.artist);
        case 'bpm':
          return dir * (a.bpm - b.bpm);
        case 'key':
          const aOrder = CAMELOT_ORDER[a.camelot] ?? 99;
          const bOrder = CAMELOT_ORDER[b.camelot] ?? 99;
          return dir * (aOrder - bOrder);
        default:
          return 0;
      }
    });
  }, [analyzedTracks, librarySearch, artistFilter, librarySort, sortDirection]);

  // Toggle library sort
  const handleSortClick = (field: LibrarySort) => {
    if (librarySort === field) {
      setSortDirection(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setLibrarySort(field);
      setSortDirection('asc');
    }
  };

  // Toggle track selection for search results
  const toggleTrackSelection = (spotifyId: string) => {
    setSelectedTracks(prev => {
      const next = new Set(prev);
      if (next.has(spotifyId)) {
        next.delete(spotifyId);
      } else {
        next.add(spotifyId);
      }
      return next;
    });
  };

  // Import handler (works for both modes)
  const handleImport = async (tracksToImport: SpotifyTrack[]) => {
    if (!tracksToImport.length) return;

    setImporting(true);
    setImportLog([]);

    try {
      // Filter out already analyzed tracks
      const analyzed = new Set(analyzedTracks.map(t => t.spotify_id));
      const toImport = tracksToImport
        .filter(t => !analyzed.has(t.spotify_id))
        .map(t => ({
          spotify_id: t.spotify_id,
          name: t.name,
          artist: t.artist,
          artist_id: t.artist_id,
          duration_ms: t.duration_ms,
          album: t.album,
          album_art: t.album_art,
        }));

      if (!toImport.length) {
        setImportLog([{ type: 'complete' }]);
        setImporting(false);
        return;
      }

      const { session_id } = await importTracks(userId, toImport);

      subscribeToImport(
        session_id,
        (event) => {
          setImportLog(log => [...log, event]);
          if (event.type === 'complete') {
            setImporting(false);
            getAnalyzedTracks().then(setAnalyzedTracks);
            getStats().then(setStats);
            setSelectedTracks(new Set());
          }
        },
        (error) => {
          console.error('Import error:', error);
          setImporting(false);
        }
      );
    } catch (error) {
      console.error('Import error:', error);
      setImporting(false);
    }
  };

  // Import playlist
  const handleImportPlaylist = () => handleImport(playlistTracks);

  // Import selected search results
  const handleImportSelected = () => {
    const tracks = searchResults.filter(t => selectedTracks.has(t.spotify_id));
    handleImport(tracks);
  };

  // Quick add single track
  const handleQuickAdd = (track: SpotifyTrack) => {
    handleImport([track]);
  };

  return (
    <div className="import-tab">
      {/* Stats bar */}
      {stats && (
        <div className="stats-bar">
          <span><strong>{stats.analyzed}</strong> analyzed</span>
          <span><strong>{stats.pending}</strong> pending</span>
          <span><strong>{stats.analyzing}</strong> analyzing</span>
          {stats.failed > 0 && <span className="failed"><strong>{stats.failed}</strong> failed</span>}
        </div>
      )}

      {/* Import mode toggle */}
      <div className="import-mode-toggle">
        <button
          className={importMode === 'playlist' ? 'active' : ''}
          onClick={() => setImportMode('playlist')}
        >
          Add Playlist
        </button>
        <button
          className={importMode === 'track' ? 'active' : ''}
          onClick={() => setImportMode('track')}
        >
          Add Track
        </button>
      </div>

      {/* Playlist Mode */}
      {importMode === 'playlist' && (
        <div className="import-section">
          <div className="section-header">
            <h3>Your Playlists</h3>
            <div className="playlist-controls">
              <input
                type="text"
                placeholder="Search playlists..."
                value={playlistSearch}
                onChange={(e) => setPlaylistSearch(e.target.value)}
                className="playlist-search"
              />
              <select
                value={playlistSort}
                onChange={(e) => setPlaylistSort(e.target.value as PlaylistSort)}
                className="playlist-sort"
              >
                <option value="name">Sort by Name</option>
                <option value="tracks">Sort by Tracks</option>
                <option value="owner">Sort by Owner</option>
              </select>
              <button
                className="refresh-btn"
                onClick={refreshPlaylists}
                disabled={loadingPlaylists}
                title="Refresh playlists"
              >
                {loadingPlaylists ? '...' : '↻'}
              </button>
            </div>
          </div>

          {loadingPlaylists ? (
            <div className="loading-playlists">Loading playlists...</div>
          ) : (
            <div className="playlist-grid">
              {/* Liked Songs */}
              <div
                className={`playlist-card ${selectedPlaylist?.id === 'liked' ? 'selected' : ''}`}
                onClick={() => setSelectedPlaylist({ id: 'liked', name: 'Liked Songs', track_count: 0, image: null, owner: 'You' })}
              >
                <div className="playlist-cover liked-songs">
                  <span>♥</span>
                </div>
                <div className="playlist-info">
                  <div className="playlist-name">Liked Songs</div>
                  <div className="playlist-owner">Your library</div>
                </div>
              </div>

              {sortedPlaylists.map(playlist => (
                <div
                  key={playlist.id}
                  className={`playlist-card ${selectedPlaylist?.id === playlist.id ? 'selected' : ''}`}
                  onClick={() => setSelectedPlaylist(playlist)}
                >
                  {playlist.image ? (
                    <img src={playlist.image} alt="" className="playlist-cover" />
                  ) : (
                    <div className="playlist-cover no-image">
                      <span>♪</span>
                    </div>
                  )}
                  <div className="playlist-info">
                    <div className="playlist-name">{playlist.name}</div>
                    <div className="playlist-meta">
                      <span>{playlist.track_count} tracks</span>
                      <span>·</span>
                      <span>{playlist.owner}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Selected playlist actions */}
          {selectedPlaylist && (
            <div className="selected-playlist-bar">
              <div className="selected-info">
                <strong>{selectedPlaylist.name}</strong>
                {loadingTracks ? (
                  <span> · Loading tracks...</span>
                ) : (
                  <span> · {playlistTracks.length} tracks</span>
                )}
              </div>
              <button
                onClick={handleImportPlaylist}
                disabled={!playlistTracks.length || importing || loadingTracks}
              >
                {importing ? 'Importing...' : `Import ${playlistTracks.length} tracks`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Track Search Mode */}
      {importMode === 'track' && (
        <div className="import-section">
          <div className="section-header">
            <h3>Search Spotify</h3>
          </div>

          <div className="track-search-input">
            <input
              type="text"
              placeholder="Search for songs, artists..."
              value={trackSearch}
              onChange={(e) => setTrackSearch(e.target.value)}
              autoFocus
            />
            {searchLoading && <span className="search-loading">Searching...</span>}
          </div>

          {searchResults.length > 0 && (
            <>
              <div className="search-results">
                {searchResults.map(track => {
                  const isSelected = selectedTracks.has(track.spotify_id);
                  const alreadyAnalyzed = analyzedTracks.some(t => t.spotify_id === track.spotify_id);

                  return (
                    <div
                      key={track.spotify_id}
                      className={`search-result-item ${isSelected ? 'selected' : ''} ${alreadyAnalyzed ? 'analyzed' : ''}`}
                    >
                      {track.album_art && (
                        <img src={track.album_art} alt="" className="album-art" />
                      )}
                      <div className="track-info">
                        <div className="track-name">{track.name}</div>
                        <div className="track-artist">{track.artist}</div>
                      </div>
                      {alreadyAnalyzed ? (
                        <span className="already-badge">✓ Analyzed</span>
                      ) : (
                        <div className="track-actions">
                          <button
                            className={`select-btn ${isSelected ? 'selected' : ''}`}
                            onClick={() => toggleTrackSelection(track.spotify_id)}
                            title={isSelected ? 'Remove from selection' : 'Add to selection'}
                          >
                            {isSelected ? '✓' : '+'}
                          </button>
                          <button
                            className="quick-add-btn"
                            onClick={() => handleQuickAdd(track)}
                            disabled={importing}
                            title="Import now"
                          >
                            ⚡
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {selectedTracks.size > 0 && (
                <div className="selected-tracks-bar">
                  <span>{selectedTracks.size} tracks selected</span>
                  <button
                    onClick={handleImportSelected}
                    disabled={importing}
                  >
                    {importing ? 'Importing...' : `Import ${selectedTracks.size} tracks`}
                  </button>
                </div>
              )}
            </>
          )}

          {trackSearch.length >= 2 && !searchLoading && searchResults.length === 0 && (
            <div className="no-results">No tracks found for "{trackSearch}"</div>
          )}
        </div>
      )}

      {/* Import progress */}
      {importLog.length > 0 && (
        <div className="import-log">
          {importLog.slice(-5).map((event, i) => (
            <div key={i} className={`log-entry ${event.type} ${event.status || ''}`}>
              {event.type === 'track_start' && (
                <span>▶ {event.track} - {event.artist} ({event.index! + 1}/{event.total})</span>
              )}
              {event.type === 'step' && (
                <span>  {event.step}...</span>
              )}
              {event.type === 'track_complete' && event.status === 'complete' && (
                <span className="success">✓ {event.track} - {event.bpm} BPM, {event.key}</span>
              )}
              {event.type === 'track_complete' && event.status === 'failed' && (
                <span className="error">✗ {event.track}: {event.error}</span>
              )}
              {event.type === 'track_complete' && event.status === 'already_analyzed' && (
                <span className="skip">⊘ {event.track} (already analyzed)</span>
              )}
              {event.type === 'complete' && (
                <span className="done">Import complete!</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Library section */}
      <div className="library-section">
        <h3>Analyzed Library ({filteredTracks.length})</h3>

        <div className="library-filters">
          <input
            type="text"
            placeholder="Search tracks..."
            value={librarySearch}
            onChange={(e) => setLibrarySearch(e.target.value)}
          />
          <select
            value={artistFilter}
            onChange={(e) => setArtistFilter(e.target.value)}
          >
            <option value="">All artists</option>
            {artists.map(a => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>

        {/* Sort buttons */}
        <div className="library-sort-buttons">
          <button
            className={librarySort === 'name' ? 'active' : ''}
            onClick={() => handleSortClick('name')}
          >
            Name {librarySort === 'name' && (sortDirection === 'asc' ? '↑' : '↓')}
          </button>
          <button
            className={librarySort === 'artist' ? 'active' : ''}
            onClick={() => handleSortClick('artist')}
          >
            Artist {librarySort === 'artist' && (sortDirection === 'asc' ? '↑' : '↓')}
          </button>
          <button
            className={librarySort === 'bpm' ? 'active' : ''}
            onClick={() => handleSortClick('bpm')}
          >
            BPM {librarySort === 'bpm' && (sortDirection === 'asc' ? '↑' : '↓')}
          </button>
          <button
            className={librarySort === 'key' ? 'active' : ''}
            onClick={() => handleSortClick('key')}
          >
            Key {librarySort === 'key' && (sortDirection === 'asc' ? '↑' : '↓')}
          </button>
        </div>

        <div className="track-list">
          {filteredTracks.map(track => (
            <div
              key={track.spotify_id}
              className="track-item"
              onClick={() => onSelectTrack(track)}
            >
              {track.album_art && (
                <img src={track.album_art} alt="" className="album-art" />
              )}
              <div className="track-info">
                <div className="track-name">{track.name}</div>
                <div className="track-artist">{track.artist}</div>
              </div>
              <div className="track-meta">
                <span className="bpm">{track.bpm} BPM</span>
                <span className="key">{track.camelot}</span>
              </div>
              <div className="mini-waveform">
                <Waveform
                  peaks={track.peaks}
                  duration={track.duration}
                  height={30}
                  mini
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
