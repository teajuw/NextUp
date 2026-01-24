import { useState, useEffect, useRef, useCallback } from 'react'

export default function SpotifyModal({ isOpen, onClose, onTrackDownloaded }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState({})
  const [activeTab, setActiveTab] = useState('search') // 'search', 'spotify'
  const [playlistUrl, setPlaylistUrl] = useState('')
  const [playlistLoading, setPlaylistLoading] = useState(false)

  // Track failed downloads that need YouTube URL
  const [failedTracks, setFailedTracks] = useState({}) // spotify_id -> error message
  const [youtubeUrls, setYoutubeUrls] = useState({}) // spotify_id -> youtube url input

  // Preview playback
  const [playingPreview, setPlayingPreview] = useState(null) // spotify_id of currently playing
  const audioRef = useRef(null)

  const inputRef = useRef(null)
  const debounceRef = useRef(null)

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
    if (!isOpen) {
      setQuery('')
      setResults([])
      setActiveTab('search')
      setPlaylistUrl('')
      setFailedTracks({})
      setYoutubeUrls({})
      // Stop any playing preview
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
      }
      setPlayingPreview(null)
    }
  }, [isOpen])

  // Handle preview playback
  const togglePreview = (track) => {
    if (!track.preview_url) return

    if (playingPreview === track.spotify_id) {
      // Stop current preview
      audioRef.current?.pause()
      setPlayingPreview(null)
    } else {
      // Play new preview
      if (audioRef.current) {
        audioRef.current.src = track.preview_url
        audioRef.current.play()
        setPlayingPreview(track.spotify_id)
      }
    }
  }

  // Handle audio ending
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handleEnded = () => setPlayingPreview(null)
    audio.addEventListener('ended', handleEnded)
    return () => audio.removeEventListener('ended', handleEnded)
  }, [])

  // Close on Escape
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      return () => document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  // Debounced search
  const search = useCallback(async (searchQuery) => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setResults([])
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`/api/import/search?q=${encodeURIComponent(searchQuery)}&limit=20`)
      if (res.ok) {
        const data = await res.json()
        setResults(data)
      }
    } catch (err) {
      console.error('Search error:', err)
      setResults([])
    }
    setLoading(false)
  }, [])

  // Handle input change with debounce
  const handleInputChange = (e) => {
    const value = e.target.value
    setQuery(value)

    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    debounceRef.current = setTimeout(() => {
      search(value)
    }, 300)
  }

  const downloadTrack = async (track, e, youtubeUrl = null) => {
    e?.stopPropagation()
    e?.preventDefault()

    if (downloading[track.spotify_id]) return

    // Clear any previous failure state for this track
    setFailedTracks((prev) => {
      const next = { ...prev }
      delete next[track.spotify_id]
      return next
    })

    setDownloading((prev) => ({ ...prev, [track.spotify_id]: true }))
    try {
      // Build URL with optional youtube_url parameter
      let url = `/api/import/download/${track.spotify_id}`
      if (youtubeUrl) {
        url += `?youtube_url=${encodeURIComponent(youtubeUrl)}`
      }

      const res = await fetch(url, { method: 'POST' })
      const result = await res.json()

      if (result.status === 'downloaded' || result.status === 'exists') {
        setResults((prev) =>
          prev.map((t) =>
            t.spotify_id === track.spotify_id
              ? { ...t, downloaded: true, filepath: result.filepath }
              : t
          )
        )
        // Clear YouTube URL input on success
        setYoutubeUrls((prev) => {
          const next = { ...prev }
          delete next[track.spotify_id]
          return next
        })
        onTrackDownloaded?.(result)
      } else {
        // Download failed - always offer YouTube URL retry as fallback
        const error = result.error || 'Download failed'

        setFailedTracks((prev) => ({
          ...prev,
          [track.spotify_id]: { error, needsYoutubeUrl: true }
        }))
        console.error('Download failed:', error)
      }
    } catch (err) {
      console.error('Download error:', err)
      setFailedTracks((prev) => ({
        ...prev,
        [track.spotify_id]: { error: 'Network error', needsYoutubeUrl: false }
      }))
    }
    setDownloading((prev) => ({ ...prev, [track.spotify_id]: false }))
  }

  const retryWithYoutubeUrl = (track, e) => {
    const youtubeUrl = youtubeUrls[track.spotify_id]
    if (!youtubeUrl?.trim()) return
    downloadTrack(track, e, youtubeUrl.trim())
  }

  const loadPlaylist = async () => {
    if (!playlistUrl.trim()) return

    setPlaylistLoading(true)
    try {
      const res = await fetch(`/api/import/url?url=${encodeURIComponent(playlistUrl)}`)
      if (res.ok) {
        const data = await res.json()
        setResults(data.tracks || [])
        setActiveTab('search')
        setPlaylistUrl('')
      }
    } catch (err) {
      console.error('Playlist load error:', err)
    }
    setPlaylistLoading(false)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-12">
      {/* Hidden audio element for previews */}
      <audio ref={audioRef} />

      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-2xl mx-4">
        {/* Header with tabs */}
        <div className="flex items-center gap-2 mb-2">
          <button
            onClick={() => setActiveTab('search')}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              activeTab === 'search' ? 'bg-neutral-700 text-white' : 'text-neutral-400 hover:text-white'
            }`}
          >
            Search
          </button>
          <button
            onClick={() => setActiveTab('spotify')}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              activeTab === 'spotify' ? 'bg-neutral-700 text-white' : 'text-neutral-400 hover:text-white'
            }`}
          >
            Spotify URL
          </button>
        </div>

        {/* Search input */}
        {activeTab === 'search' && (
          <div className="relative">
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={handleInputChange}
              placeholder="Search tracks or playlists..."
              className="w-full px-4 py-3 pl-11 bg-neutral-800 border border-neutral-700 rounded-xl text-white placeholder-neutral-500 focus:outline-none focus:border-green-500"
            />
            <svg
              className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            {loading && (
              <div className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
            )}
          </div>
        )}

        {/* Spotify URL input */}
        {activeTab === 'spotify' && (
          <div className="flex gap-2">
            <input
              type="text"
              value={playlistUrl}
              onChange={(e) => setPlaylistUrl(e.target.value)}
              placeholder="Paste Spotify playlist or track URL..."
              className="flex-1 px-4 py-3 bg-neutral-800 border border-neutral-700 rounded-xl text-white placeholder-neutral-500 focus:outline-none focus:border-green-500"
              onKeyDown={(e) => e.key === 'Enter' && loadPlaylist()}
            />
            <button
              onClick={loadPlaylist}
              disabled={playlistLoading}
              className="px-4 py-3 bg-green-600 hover:bg-green-500 disabled:bg-neutral-700 rounded-xl font-medium transition-colors"
            >
              {playlistLoading ? 'Loading...' : 'Load'}
            </button>
          </div>
        )}

        {/* Results */}
        {results.length > 0 && (
          <div className="mt-2 bg-neutral-900 border border-neutral-800 rounded-xl overflow-hidden shadow-2xl max-h-[65vh] overflow-y-auto">
            {results.map((track) => {
              const failure = failedTracks[track.spotify_id]
              const isRetrying = downloading[track.spotify_id] && youtubeUrls[track.spotify_id]

              return (
                <div
                  key={track.spotify_id}
                  className="border-b border-neutral-800/50 last:border-0"
                >
                  <div className="flex items-center gap-3 px-3 py-2 hover:bg-neutral-800 transition-colors">
                    {/* Cover art with preview button */}
                    <div className="relative w-10 h-10 flex-shrink-0 group">
                      {track.cover_url && (
                        <img src={track.cover_url} alt="" className="w-10 h-10 rounded" />
                      )}
                      {track.preview_url && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            togglePreview(track)
                          }}
                          className="absolute inset-0 flex items-center justify-center bg-black/60 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Preview"
                        >
                          {playingPreview === track.spotify_id ? (
                            <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                              <rect x="6" y="4" width="4" height="16" />
                              <rect x="14" y="4" width="4" height="16" />
                            </svg>
                          ) : (
                            <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          )}
                        </button>
                      )}
                      {/* Playing indicator */}
                      {playingPreview === track.spotify_id && (
                        <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full animate-pulse" />
                      )}
                    </div>

                    {/* Track info */}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white truncate">{track.name}</div>
                      <div className="text-xs text-neutral-500 truncate">{track.artist}</div>
                    </div>

                    {/* Duration */}
                    <div className="text-xs text-neutral-600 tabular-nums flex-shrink-0">
                      {Math.floor(track.duration / 60)}:{(track.duration % 60).toString().padStart(2, '0')}
                    </div>

                    {/* Download button / status */}
                    {track.downloaded ? (
                      <span className="text-xs text-green-500 px-2">Added</span>
                    ) : downloading[track.spotify_id] ? (
                      <div className="w-8 h-8 flex items-center justify-center">
                        <div className="w-4 h-4 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : failure ? (
                      <span className="text-xs text-red-400 px-2">Failed</span>
                    ) : (
                      <button
                        onClick={(e) => downloadTrack(track, e)}
                        className="w-8 h-8 flex items-center justify-center bg-green-600 hover:bg-green-500 rounded-lg transition-colors text-white flex-shrink-0"
                        title="Add to library"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                      </button>
                    )}
                  </div>

                  {/* YouTube URL fallback for failed downloads */}
                  {failure?.needsYoutubeUrl && (
                    <div className="px-3 pb-2 bg-neutral-800/50">
                      <div className="text-xs text-red-400 mb-1.5">{failure.error}</div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={youtubeUrls[track.spotify_id] || ''}
                          onChange={(e) => setYoutubeUrls((prev) => ({ ...prev, [track.spotify_id]: e.target.value }))}
                          placeholder="Paste YouTube URL to retry..."
                          className="flex-1 px-2 py-1.5 bg-neutral-700 border border-neutral-600 rounded text-white placeholder-neutral-500 focus:outline-none focus:border-red-500 text-xs"
                          onKeyDown={(e) => e.key === 'Enter' && retryWithYoutubeUrl(track, e)}
                        />
                        <button
                          onClick={(e) => retryWithYoutubeUrl(track, e)}
                          disabled={!youtubeUrls[track.spotify_id]?.trim() || isRetrying}
                          className="px-3 py-1.5 bg-red-600 hover:bg-red-500 disabled:bg-neutral-700 disabled:text-neutral-500 rounded text-xs font-medium transition-colors flex items-center gap-1"
                        >
                          {isRetrying ? (
                            <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <>
                              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                              </svg>
                              Retry
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Empty state */}
        {query.length >= 2 && !loading && results.length === 0 && activeTab === 'search' && (
          <div className="mt-2 p-6 bg-neutral-900 border border-neutral-800 rounded-xl text-center text-neutral-500 text-sm">
            No results found
          </div>
        )}

        {/* Hint */}
        {!query && activeTab === 'search' && results.length === 0 && (
          <div className="mt-2 p-4 text-center text-neutral-600 text-sm">
            Search for tracks, artists, or albums
          </div>
        )}
      </div>
    </div>
  )
}
