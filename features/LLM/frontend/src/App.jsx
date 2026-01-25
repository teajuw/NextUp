import { useState, useEffect } from 'react'
import TopBar from './components/TopBar'
import LeftSidebar from './components/LeftSidebar'
import RemiSidebar from './components/RemiSidebar'
import SpotifyModal from './components/SpotifyModal'
import PlanTab from './components/PlanTab'
import MixTimeline from './components/MixTimeline'
import './App.css'

function App() {
  // Tab state - 'plan' or 'edit'
  const [activeTab, setActiveTab] = useState('plan')

  // Sidebar state
  const [leftCollapsed, setLeftCollapsed] = useState(false)
  const [remiCollapsed, setRemiCollapsed] = useState(false)
  const [spotifyModalOpen, setSpotifyModalOpen] = useState(false)

  // Library refresh trigger - auto-refresh every 5s when activity might change
  const [libraryRefresh, setLibraryRefresh] = useState(0)

  // Plan tab state - two tracks to compare
  const [planTrackA, setPlanTrackA] = useState(null)
  const [planTrackB, setPlanTrackB] = useState(null)
  const [analysisA, setAnalysisA] = useState(null)
  const [analysisB, setAnalysisB] = useState(null)

  // Auto-refresh library periodically to pick up newly analyzed tracks
  useEffect(() => {
    const interval = setInterval(() => {
      setLibraryRefresh(n => n + 1)
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  // Timeline tracks (for Edit tab)
  const [timelineTracks, setTimelineTracks] = useState([])

  // Playback state
  const [masterVolume, setMasterVolume] = useState(100)

  // Handle track downloaded from Spotify
  const handleTrackDownloaded = () => {
    setLibraryRefresh((n) => n + 1)
  }

  // Add track to plan (for comparison)
  const addTrackToPlan = async (track) => {
    // Fetch analysis for the track
    let analysisData = null
    if (track.analyzed && track.filepath) {
      try {
        const res = await fetch(`/api/library/analysis?filepath=${encodeURIComponent(track.filepath)}`)
        if (res.ok) {
          analysisData = await res.json()
        }
      } catch (err) {
        console.error('Failed to fetch analysis:', err)
      }
    }

    // Add to first empty slot
    if (!planTrackA) {
      setPlanTrackA(track)
      setAnalysisA(analysisData)
    } else if (!planTrackB) {
      setPlanTrackB(track)
      setAnalysisB(analysisData)
    } else {
      // Both slots full - replace B
      setPlanTrackB(track)
      setAnalysisB(analysisData)
    }
  }

  // Swap tracks A and B
  const handleSwap = () => {
    const tempTrack = planTrackA
    const tempAnalysis = analysisA
    setPlanTrackA(planTrackB)
    setAnalysisA(analysisB)
    setPlanTrackB(tempTrack)
    setAnalysisB(tempAnalysis)
  }

  // Remove track A
  const handleRemoveA = () => {
    setPlanTrackA(null)
    setAnalysisA(null)
  }

  // Remove track B
  const handleRemoveB = () => {
    setPlanTrackB(null)
    setAnalysisB(null)
  }

  // Go to edit transition
  const handleEditTransition = () => {
    // Add both tracks to timeline and switch to edit tab
    if (planTrackA && planTrackB) {
      setTimelineTracks([
        { ...planTrackA, analysis: analysisA, id: `${planTrackA.artist}-${planTrackA.title}-A` },
        { ...planTrackB, analysis: analysisB, id: `${planTrackB.artist}-${planTrackB.title}-B` }
      ])
      setActiveTab('edit')
    }
  }

  // Add track to timeline (legacy, for edit tab)
  const addTrackToTimeline = async (track) => {
    const trackId = `${track.artist}-${track.title}-${Date.now()}`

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
      if (track.analyzed && track.filepath) {
        const cachedRes = await fetch(`/api/library/analysis?filepath=${encodeURIComponent(track.filepath)}`)
        if (cachedRes.ok) {
          analysisData = await cachedRes.json()
        }
      }

      if (!analysisData) {
        const res = await fetch(newTrack.audioUrl)
        const blob = await res.blob()
        const file = new File([blob], `${track.title}.mp3`, { type: 'audio/mpeg' })
        const formData = new FormData()
        formData.append('file', file)
        const analysisRes = await fetch('/api/analyze', { method: 'POST', body: formData })
        analysisData = await analysisRes.json()
      }

      setTimelineTracks((prev) =>
        prev.map((t) => t.id === trackId ? { ...t, analyzing: false, analysis: analysisData } : t)
      )
    } catch (err) {
      console.error('Analysis error:', err)
      setTimelineTracks((prev) =>
        prev.map((t) => t.id === trackId ? { ...t, analyzing: false, error: true } : t)
      )
    }
  }

  // Remove track from timeline
  const removeTrackFromTimeline = (index) => {
    setTimelineTracks((prev) => prev.filter((_, i) => i !== index))
  }

  // Handle add track based on current tab
  const handleAddTrack = (track) => {
    if (activeTab === 'plan') {
      addTrackToPlan(track)
    } else {
      addTrackToTimeline(track)
    }
  }

  // Handle add track button (opens sidebar if collapsed)
  const handleAddTrackClick = () => {
    if (leftCollapsed) {
      setLeftCollapsed(false)
    }
  }

  return (
    <div className="h-screen bg-neutral-950 flex flex-col overflow-hidden">
      {/* Top Bar */}
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {/* Main layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Library */}
        <LeftSidebar
          collapsed={leftCollapsed}
          onToggle={() => setLeftCollapsed(!leftCollapsed)}
          onImportClick={() => setSpotifyModalOpen(true)}
          onAddTrack={handleAddTrack}
          refreshTrigger={libraryRefresh}
          addButtonLabel={activeTab === 'plan' ? 'Add to Plan' : 'Add to Timeline'}
        />

        {/* Main content - Tab-based */}
        <main className="flex-1 overflow-y-auto p-4 bg-neutral-950">
          {activeTab === 'plan' ? (
            <PlanTab
              trackA={planTrackA}
              trackB={planTrackB}
              analysisA={analysisA}
              analysisB={analysisB}
              onSwap={handleSwap}
              onEditTransition={handleEditTransition}
              onRemoveA={handleRemoveA}
              onRemoveB={handleRemoveB}
            />
          ) : (
            <MixTimeline
              tracks={timelineTracks}
              onRemoveTrack={removeTrackFromTimeline}
              onAddTrack={handleAddTrackClick}
              masterVolume={masterVolume}
            />
          )}
        </main>

        {/* Right Sidebar - REMI */}
        <RemiSidebar
          collapsed={remiCollapsed}
          onToggle={() => setRemiCollapsed(!remiCollapsed)}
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
