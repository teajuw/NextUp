import { useState } from 'react'

export default function SpotifySearch({ onTrackDownloaded }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState({})

  const search = async () => {
    if (!query.trim()) return
    setLoading(true)
    try {
      const res = await fetch(`/api/import/search?q=${encodeURIComponent(query)}&limit=10`)
      const data = await res.json()
      setResults(data)
    } catch (err) {
      console.error('Search error:', err)
    }
    setLoading(false)
  }

  const downloadTrack = async (track) => {
    setDownloading((prev) => ({ ...prev, [track.spotify_id]: true }))
    try {
      const res = await fetch(`/api/import/download/${track.spotify_id}`, {
        method: 'POST',
      })
      const result = await res.json()

      if (result.status === 'downloaded' || result.status === 'exists') {
        // Update the track in results to show it's downloaded
        setResults((prev) =>
          prev.map((t) =>
            t.spotify_id === track.spotify_id
              ? { ...t, downloaded: true, filepath: result.filepath }
              : t
          )
        )
        onTrackDownloaded?.(result)
      } else {
        alert(`Download failed: ${result.error}`)
      }
    } catch (err) {
      console.error('Download error:', err)
      alert('Download failed')
    }
    setDownloading((prev) => ({ ...prev, [track.spotify_id]: false }))
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') search()
  }

  return (
    <div className="space-y-4">
      {/* Search bar */}
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search Spotify (artist, track, or paste URL)"
          className="flex-1 px-4 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-green-500"
        />
        <button
          onClick={search}
          disabled={loading}
          className="px-6 py-2 bg-green-600 hover:bg-green-500 disabled:bg-neutral-700 rounded-lg font-medium transition-colors"
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </div>

      {/* Results */}
      {results.length > 0 && (
        <div className="space-y-2">
          {results.map((track) => (
            <div
              key={track.spotify_id}
              className="flex items-center gap-4 p-3 bg-neutral-900 border border-neutral-800 rounded-lg"
            >
              {/* Cover art */}
              {track.cover_url && (
                <img
                  src={track.cover_url}
                  alt=""
                  className="w-12 h-12 rounded"
                />
              )}

              {/* Track info */}
              <div className="flex-1 min-w-0">
                <div className="font-medium text-white truncate">{track.name}</div>
                <div className="text-sm text-neutral-400 truncate">
                  {track.artist} · {track.album}
                </div>
              </div>

              {/* Duration */}
              <div className="text-sm text-neutral-500">
                {Math.floor(track.duration / 60)}:{(track.duration % 60).toString().padStart(2, '0')}
              </div>

              {/* Download button */}
              {track.downloaded ? (
                <span className="px-3 py-1 text-sm text-green-400 bg-green-500/10 rounded">
                  ✓ Downloaded
                </span>
              ) : downloading[track.spotify_id] ? (
                <span className="px-3 py-1 text-sm text-neutral-400">
                  Downloading...
                </span>
              ) : (
                <button
                  onClick={() => downloadTrack(track)}
                  className="px-3 py-1 text-sm bg-neutral-700 hover:bg-neutral-600 rounded transition-colors"
                >
                  Download
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
