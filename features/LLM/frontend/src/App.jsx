import { useState } from 'react'
import SpotifySearch from './components/SpotifySearch'
import Library from './components/Library'
import TrackCard from './components/TrackCard'
import './App.css'

function App() {
  const [selectedTrack, setSelectedTrack] = useState(null)
  const [libraryRefresh, setLibraryRefresh] = useState(0)
  const [analyzing, setAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState(null)

  const handleTrackDownloaded = () => {
    // Trigger library refresh
    setLibraryRefresh((n) => n + 1)
  }

  const handleSelectTrack = async (track) => {
    setSelectedTrack(track)
    setAnalysis(null)
    setAnalyzing(true)

    try {
      // Create a File object from the filepath for the analyze endpoint
      const res = await fetch(`/api/library/audio?artist=${encodeURIComponent(track.artist)}&title=${encodeURIComponent(track.title)}`)
      const blob = await res.blob()
      const file = new File([blob], `${track.title}.mp3`, { type: 'audio/mpeg' })

      const formData = new FormData()
      formData.append('file', file)

      const analysisRes = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      })
      const analysisData = await analysisRes.json()
      setAnalysis(analysisData)
    } catch (err) {
      console.error('Analysis error:', err)
    }
    setAnalyzing(false)
  }

  return (
    <div className="min-h-screen bg-neutral-950 flex">
      {/* Sidebar - Library */}
      <aside className="w-64 border-r border-neutral-800 p-4 flex flex-col">
        <div className="flex items-center gap-2 mb-6">
          <span className="text-xl">🐀</span>
          <h1 className="text-lg font-bold text-white">REMI</h1>
        </div>

        <div className="text-xs text-neutral-500 uppercase tracking-wider mb-3">
          Library
        </div>

        <div className="flex-1 overflow-y-auto">
          <Library
            onSelectTrack={handleSelectTrack}
            refreshTrigger={libraryRefresh}
          />
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 overflow-y-auto">
        {/* Search */}
        <div className="mb-8">
          <h2 className="text-sm text-neutral-500 uppercase tracking-wider mb-3">
            Import from Spotify
          </h2>
          <SpotifySearch onTrackDownloaded={handleTrackDownloaded} />
        </div>

        {/* Selected track */}
        {selectedTrack && (
          <div>
            <h2 className="text-sm text-neutral-500 uppercase tracking-wider mb-3">
              Selected Track
            </h2>

            {analyzing ? (
              <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-8 text-center">
                <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                <p className="text-neutral-400">Analyzing {selectedTrack.title}...</p>
                <p className="text-neutral-600 text-sm mt-2">This takes ~50s for new tracks</p>
              </div>
            ) : analysis ? (
              <TrackCard
                track={analysis}
                audioUrl={`/api/library/audio?artist=${encodeURIComponent(selectedTrack.artist)}&title=${encodeURIComponent(selectedTrack.title)}`}
              />
            ) : (
              <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-4">
                <div className="font-medium text-white">{selectedTrack.title}</div>
                <div className="text-sm text-neutral-400">{selectedTrack.artist}</div>
              </div>
            )}
          </div>
        )}

        {/* Empty state */}
        {!selectedTrack && (
          <div className="mt-16 text-center text-neutral-500">
            <p className="text-lg mb-2">Search for tracks above</p>
            <p className="text-sm">
              or select a track from your library to analyze
            </p>
          </div>
        )}
      </main>
    </div>
  )
}

export default App
