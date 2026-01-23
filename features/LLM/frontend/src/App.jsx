import { useState } from 'react'
import UploadZone from './components/UploadZone'
import TrackCard from './components/TrackCard'
import './App.css'

function App() {
  const [tracks, setTracks] = useState([])
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [error, setError] = useState(null)

  const handleUpload = async (files) => {
    setIsAnalyzing(true)
    setError(null)

    for (const file of files) {
      try {
        const formData = new FormData()
        formData.append('file', file)

        const response = await fetch('/api/analyze', {
          method: 'POST',
          body: formData,
        })

        if (!response.ok) {
          throw new Error(`Analysis failed: ${response.statusText}`)
        }

        const analysis = await response.json()

        // Create object URL for audio playback
        const audioUrl = URL.createObjectURL(file)

        setTracks((prev) => [
          ...prev,
          {
            id: analysis.file_hash,
            analysis,
            audioUrl,
            file,
          },
        ])
      } catch (err) {
        console.error('Upload error:', err)
        setError(err.message)
      }
    }

    setIsAnalyzing(false)
  }

  return (
    <div className="min-h-screen bg-neutral-950">
      {/* Header */}
      <header className="border-b border-neutral-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🐀</span>
            <h1 className="text-xl font-bold text-white">lil chef</h1>
          </div>
          <div className="text-sm text-neutral-500">
            AI-Assisted Mix Editor
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Upload Zone */}
        <UploadZone onUpload={handleUpload} isUploading={isAnalyzing} />

        {/* Error */}
        {error && (
          <div className="mt-4 p-4 bg-red-500/10 border border-red-500/50 rounded-lg text-red-400">
            {error}
          </div>
        )}

        {/* Tracks */}
        {tracks.length > 0 && (
          <div className="mt-8 space-y-6">
            <h2 className="text-lg font-medium text-white">
              Tracks ({tracks.length})
            </h2>
            {tracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track.analysis}
                audioUrl={track.audioUrl}
              />
            ))}
          </div>
        )}

        {/* Empty state */}
        {tracks.length === 0 && !isAnalyzing && (
          <div className="mt-16 text-center text-neutral-500">
            <p className="text-lg mb-2">No tracks yet</p>
            <p className="text-sm">
              Upload some audio files to get started with your mix
            </p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-800 px-6 py-4 mt-auto">
        <div className="max-w-6xl mx-auto flex items-center justify-between text-sm text-neutral-600">
          <span>Phase 2: Frontend & Import</span>
          <span>Anyone can mix.</span>
        </div>
      </footer>
    </div>
  )
}

export default App
