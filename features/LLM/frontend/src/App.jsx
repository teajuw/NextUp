import { useState, useEffect } from 'react'
import TopBar from './components/TopBar'
import LeftSidebar from './components/LeftSidebar'
import ActivitySidebar from './components/ActivitySidebar'
import SpotifyModal from './components/SpotifyModal'
import MixTimeline from './components/MixTimeline'
import './App.css'

function App() {
  // Sidebar state
  const [leftCollapsed, setLeftCollapsed] = useState(false)
  const [rightCollapsed, setRightCollapsed] = useState(false) // Activity sidebar starts expanded
  const [spotifyModalOpen, setSpotifyModalOpen] = useState(false)

  // Library refresh trigger - auto-refresh every 5s when activity might change
  const [libraryRefresh, setLibraryRefresh] = useState(0)

  // Auto-refresh library periodically to pick up newly analyzed tracks
  useEffect(() => {
    const interval = setInterval(() => {
      setLibraryRefresh(n => n + 1)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  // Timeline tracks
  const [timelineTracks, setTimelineTracks] = useState([])

  // Playback state (for future timeline playback)
  const [isPlaying, setIsPlaying] = useState(false)
  const [masterVolume, setMasterVolume] = useState(100)

  // Handle track downloaded from Spotify
  const handleTrackDownloaded = () => {
    setLibraryRefresh((n) => n + 1)
  }

  // Add track to timeline
  const addTrackToTimeline = async (track) => {
    // Generate unique ID
    const trackId = `${track.artist}-${track.title}-${Date.now()}`

    // Add track with loading state
    const newTrack = {
      id: trackId,
      ...track,
      analyzing: true,
      analysis: null,
      audioUrl: `/api/library/audio?artist=${encodeURIComponent(track.artist)}&title=${encodeURIComponent(track.title)}`,
    }

    setTimelineTracks((prev) => [...prev, newTrack])

    try {
      let analysisData = null

      // If track is already analyzed, fetch cached analysis (fast path)
      if (track.analyzed && track.filepath) {
        const cachedRes = await fetch(`/api/library/analysis?filepath=${encodeURIComponent(track.filepath)}`)
        if (cachedRes.ok) {
          analysisData = await cachedRes.json()
        }
      }

      // Fallback: upload and analyze (for non-cached tracks)
      if (!analysisData) {
        const res = await fetch(newTrack.audioUrl)
        const blob = await res.blob()
        const file = new File([blob], `${track.title}.mp3`, { type: 'audio/mpeg' })

        const formData = new FormData()
        formData.append('file', file)

        const analysisRes = await fetch('/api/analyze', {
          method: 'POST',
          body: formData,
        })
        analysisData = await analysisRes.json()
      }

      // Update track with analysis
      setTimelineTracks((prev) =>
        prev.map((t) =>
          t.id === trackId
            ? { ...t, analyzing: false, analysis: analysisData }
            : t
        )
      )
    } catch (err) {
      console.error('Analysis error:', err)
      // Keep track but mark as failed
      setTimelineTracks((prev) =>
        prev.map((t) =>
          t.id === trackId
            ? { ...t, analyzing: false, error: true }
            : t
        )
      )
    }
  }

  // Remove track from timeline
  const removeTrackFromTimeline = (index) => {
    setTimelineTracks((prev) => prev.filter((_, i) => i !== index))
  }

  // Handle add track button (opens sidebar if collapsed)
  const handleAddTrackClick = () => {
    if (leftCollapsed) {
      setLeftCollapsed(false)
    }
  }

  // Transport controls (placeholder for now)
  const handlePlay = () => setIsPlaying(true)
  const handlePause = () => setIsPlaying(false)
  const handleStop = () => setIsPlaying(false)

  return (
    <div className="h-screen bg-neutral-950 flex flex-col overflow-hidden">
      {/* Top Bar */}
      <TopBar
        isPlaying={isPlaying}
        onPlay={handlePlay}
        onPause={handlePause}
        onStop={handleStop}
        masterVolume={masterVolume}
        onMasterVolumeChange={setMasterVolume}
      />

      {/* Main layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <LeftSidebar
          collapsed={leftCollapsed}
          onToggle={() => setLeftCollapsed(!leftCollapsed)}
          onImportClick={() => setSpotifyModalOpen(true)}
          onAddTrack={addTrackToTimeline}
          refreshTrigger={libraryRefresh}
        />

        {/* Main content - Timeline */}
        <main className="flex-1 overflow-y-auto p-6 bg-neutral-950">
          <MixTimeline
            tracks={timelineTracks}
            onRemoveTrack={removeTrackFromTimeline}
            onAddTrack={handleAddTrackClick}
            masterVolume={masterVolume}
          />
        </main>

        {/* Right Sidebar - Activity Hub */}
        <ActivitySidebar
          collapsed={rightCollapsed}
          onToggle={() => setRightCollapsed(!rightCollapsed)}
        />
      </div>

      {/* Spotify Import Modal */}
      <SpotifyModal
        isOpen={spotifyModalOpen}
        onClose={() => setSpotifyModalOpen(false)}
        onTrackDownloaded={handleTrackDownloaded}
      />
    </div>
  )
}

export default App
