import { useState, useEffect } from 'react'

export default function Library({ onSelectTrack, refreshTrigger }) {
  const [tracks, setTracks] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchLibrary = async () => {
    try {
      const res = await fetch('/api/library')
      const data = await res.json()
      setTracks(data.tracks)
    } catch (err) {
      console.error('Failed to fetch library:', err)
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchLibrary()
  }, [refreshTrigger])

  if (loading) {
    return (
      <div className="text-neutral-500 text-sm">Loading library...</div>
    )
  }

  if (tracks.length === 0) {
    return (
      <div className="text-neutral-500 text-sm">
        No tracks yet. Search and download some tracks to get started.
      </div>
    )
  }

  // Group by artist
  const byArtist = tracks.reduce((acc, track) => {
    if (!acc[track.artist]) acc[track.artist] = []
    acc[track.artist].push(track)
    return acc
  }, {})

  return (
    <div className="space-y-4">
      <div className="text-sm text-neutral-500">
        {tracks.length} tracks in ~/Music/REMI
      </div>

      {Object.entries(byArtist)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([artist, artistTracks]) => (
          <div key={artist}>
            <div className="text-xs text-neutral-500 uppercase tracking-wider mb-2">
              {artist}
            </div>
            <div className="space-y-1">
              {artistTracks.map((track) => (
                <button
                  key={track.filepath}
                  onClick={() => onSelectTrack?.(track)}
                  className="w-full text-left px-3 py-2 rounded hover:bg-neutral-800 transition-colors group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-200 group-hover:text-white truncate">
                      {track.title}
                    </span>
                    <span className="text-xs text-neutral-600">
                      {track.size_mb} MB
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
    </div>
  )
}
