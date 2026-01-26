import { useState, useEffect } from 'react'

export default function LeftSidebar({
  collapsed,
  onToggle,
  onImportClick,
  onAddTrack,
  onTrackClick,
  refreshTrigger,
  addButtonLabel = 'Add to Timeline'
}) {
  const [tracks, setTracks] = useState([])
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState('title') // title, artist
  const [stats, setStats] = useState({ total: 0, analyzed: 0 })
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const fetchLibrary = async () => {
    try {
      // Always fetch all tracks, we'll grey out non-ready ones
      const res = await fetch('/api/library?ready_only=false')
      const data = await res.json()
      setTracks(data.tracks)
      setStats({ total: data.total, analyzed: data.analyzed })
    } catch (err) {
      console.error('Failed to fetch library:', err)
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchLibrary()
  }, [refreshTrigger])

  // Filter by search query
  const filteredTracks = tracks.filter(t => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
  })

  // Sort tracks
  const sortedTracks = [...filteredTracks].sort((a, b) => {
    if (sortBy === 'artist') return a.artist.localeCompare(b.artist)
    if (sortBy === 'title') return a.title.localeCompare(b.title)
    if (sortBy === 'recent') {
      // Sort by added_at descending (newest first), nulls last
      if (!a.added_at && !b.added_at) return 0
      if (!a.added_at) return 1
      if (!b.added_at) return -1
      return new Date(b.added_at) - new Date(a.added_at)
    }
    return 0
  })

  // Group by artist if sorting by artist
  const groupedTracks = sortBy === 'artist'
    ? sortedTracks.reduce((acc, track) => {
        if (!acc[track.artist]) acc[track.artist] = []
        acc[track.artist].push(track)
        return acc
      }, {})
    : null

  if (collapsed) {
    return (
      <aside className="w-12 border-r border-neutral-800 flex flex-col items-center py-3 bg-neutral-900">
        <button
          onClick={onToggle}
          className="p-2 hover:bg-neutral-800 rounded transition-colors text-neutral-400 hover:text-white"
          title="Expand"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>

        <button
          onClick={onImportClick}
          className="mt-3 p-2 hover:bg-neutral-800 rounded transition-colors text-green-500 hover:text-green-400"
          title="Import"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </aside>
    )
  }

  return (
    <aside className="w-64 border-r border-neutral-800 flex flex-col bg-neutral-900">
      {/* Header - Library title + collapse */}
      <div className="p-3 border-b border-neutral-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-white">Library</span>
          <span className="text-xs text-neutral-500">{stats.total} tracks</span>
        </div>

        <button
          onClick={onToggle}
          className="p-1.5 hover:bg-neutral-800 rounded transition-colors text-neutral-400 hover:text-white"
          title="Collapse"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>
      </div>

      {/* Sort dropdown + search row */}
      <div className="px-3 py-2 border-b border-neutral-800 flex items-center justify-between">
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="text-xs bg-neutral-800 text-neutral-400 hover:text-neutral-300 px-2 py-1 rounded cursor-pointer focus:outline-none"
        >
          <option value="title">Sort by Title</option>
          <option value="artist">Sort by Artist</option>
          <option value="recent">Recently Added</option>
        </select>

        {/* Search icon / expanded input */}
        {searchOpen ? (
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onBlur={() => {
              if (!searchQuery.trim()) setSearchOpen(false)
            }}
            autoFocus
            placeholder="Filter..."
            className="w-24 px-2 py-1 bg-neutral-800 border border-neutral-700 rounded text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-neutral-600"
          />
        ) : (
          <button
            onClick={() => setSearchOpen(true)}
            className="p-1.5 hover:bg-neutral-800 rounded transition-colors text-neutral-400 hover:text-white"
            title="Search library"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
        )}
      </div>

      {/* Library list */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {loading ? (
          <div className="text-neutral-500 text-sm px-2 py-4">Loading...</div>
        ) : tracks.length === 0 ? (
          <div className="text-neutral-500 text-sm px-2 py-4 text-center">
            No tracks yet
          </div>
        ) : sortedTracks.length === 0 ? (
          <div className="text-neutral-500 text-sm px-2 py-4 text-center">
            No matches for "{searchQuery}"
          </div>
        ) : sortBy === 'artist' && groupedTracks ? (
          // Grouped by artist
          <div className="space-y-3">
            {Object.entries(groupedTracks)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([artist, artistTracks]) => (
                <div key={artist}>
                  <div className="text-xs text-neutral-500 px-2 py-1 sticky top-0 bg-neutral-900 font-medium">
                    {artist}
                  </div>
                  <div className="space-y-0.5">
                    {artistTracks.map((track) => (
                      <TrackItem
                        key={track.filepath}
                        track={track}
                        onAddTrack={onAddTrack}
                        onTrackClick={onTrackClick}
                        showArtist={false}
                        addLabel={addButtonLabel}
                      />
                    ))}
                  </div>
                </div>
              ))}
          </div>
        ) : (
          // Flat list
          <div className="space-y-0.5">
            {sortedTracks.map((track) => (
              <TrackItem
                key={track.filepath}
                track={track}
                onAddTrack={onAddTrack}
                onTrackClick={onTrackClick}
                showArtist={true}
                addLabel={addButtonLabel}
              />
            ))}
          </div>
        )}
      </div>

      {/* Import button - bottom, always visible */}
      <div className="px-2 py-2 border-t border-neutral-800 mt-auto">
        <button
          onClick={onImportClick}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-neutral-800 hover:bg-neutral-700 rounded-md text-sm font-medium text-white transition-colors"
        >
          {/* Spotify icon */}
          <svg className="w-4 h-4 text-[#1DB954]" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
          </svg>
          Import from Spotify
        </button>
      </div>
    </aside>
  )
}

function TrackItem({ track, onAddTrack, onTrackClick, showArtist, addLabel = 'Add' }) {
  const isReady = track.analyzed

  const handleDragStart = (e) => {
    if (!isReady) {
      e.preventDefault()
      return
    }
    e.dataTransfer.setData('application/json', JSON.stringify(track))
    e.dataTransfer.effectAllowed = 'copy'
  }

  const handleClick = () => {
    // Allow clicking even if not analyzed (for edit mode / reanalyze)
    onTrackClick?.(track)
  }

  const handleDoubleClick = () => {
    if (!isReady) return
    onAddTrack?.(track)
  }

  return (
    <div
      draggable={isReady}
      onDragStart={handleDragStart}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      className={`w-full text-left px-2 py-1.5 rounded transition-colors group flex items-center gap-2 hover:bg-neutral-800 cursor-pointer ${
        isReady ? '' : 'opacity-50'
      }`}
      title={isReady ? 'Click for details, double-click to add, or drag' : 'Click to edit or reanalyze'}
    >
      {/* Album art */}
      <div className="w-8 h-8 rounded bg-neutral-800 flex-shrink-0 flex items-center justify-center overflow-hidden">
        {track.cover_url ? (
          <img
            src={track.cover_url}
            alt=""
            className="w-full h-full object-cover"
          />
        ) : (
          <svg className="w-4 h-4 text-neutral-500" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
          </svg>
        )}
      </div>

      {/* Track info */}
      <div className="flex-1 min-w-0">
        <div className={`text-sm truncate ${isReady ? 'text-neutral-300 group-hover:text-white' : 'text-neutral-400'}`}>
          {track.title}
        </div>
        {showArtist && (
          <div className="text-xs text-neutral-600 truncate">
            {track.artist}
          </div>
        )}
      </div>

      {/* Status indicator */}
      {isReady ? (
        /* Ready: show BPM & Key */
        track.bpm && (
          <div className="text-[10px] text-neutral-600 flex-shrink-0 text-right">
            <div>{Math.round(track.bpm)}</div>
            <div>{track.key}</div>
          </div>
        )
      ) : (
        /* Analyzing: blue dot + text */
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
          <span className="text-[10px] text-blue-400">Analyzing</span>
        </div>
      )}
    </div>
  )
}
