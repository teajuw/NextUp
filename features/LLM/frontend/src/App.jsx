import { useState, useEffect } from 'react'
import TopBar from './components/TopBar'
import LeftSidebar from './components/LeftSidebar'
import RemiSidebar from './components/RemiSidebar'
import SpotifyModal from './components/SpotifyModal'
import TrackDetailModal from './components/TrackDetailModal'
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

  // Track detail modal state
  const [detailTrack, setDetailTrack] = useState(null) // { track, analysis }

  // Library refresh trigger - auto-refresh every 5s when activity might change
  const [libraryRefresh, setLibraryRefresh] = useState(0)

  // Plan tab state - array of tracks with analysis
  const [planTracks, setPlanTracks] = useState([])
  const [currentTransition, setCurrentTransition] = useState(0) // Which pair we're viewing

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
  // insertIndex is optional - if provided, inserts at that position
  const addTrackToPlan = async (track, insertIndex = null) => {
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

    const newTrack = {
      ...track,
      id: `${track.artist}-${track.title}-${Date.now()}`,
      analysis: analysisData,
    }

    setPlanTracks(prev => {
      let newTracks
      if (insertIndex !== null && insertIndex >= 0 && insertIndex <= prev.length) {
        // Insert at specific position
        newTracks = [...prev.slice(0, insertIndex), newTrack, ...prev.slice(insertIndex)]
      } else {
        // Add to end
        newTracks = [...prev, newTrack]
      }

      // Navigate to the new transition involving this track
      if (newTracks.length >= 2) {
        const targetTransition = insertIndex !== null
          ? Math.max(0, Math.min(insertIndex, newTracks.length - 2))
          : newTracks.length - 2
        setTimeout(() => setCurrentTransition(targetTransition), 0)
      }
      return newTracks
    })
  }

  // Swap current pair of tracks
  const handleSwap = () => {
    if (planTracks.length < 2) return
    const indexA = currentTransition
    const indexB = currentTransition + 1
    if (indexB >= planTracks.length) return

    setPlanTracks(prev => {
      const newTracks = [...prev]
      const temp = newTracks[indexA]
      newTracks[indexA] = newTracks[indexB]
      newTracks[indexB] = temp
      return newTracks
    })
  }

  // Remove track at index
  const handleRemoveTrack = (index) => {
    setPlanTracks(prev => {
      const newTracks = prev.filter((_, i) => i !== index)
      // Adjust current transition if needed
      const maxTransition = Math.max(0, newTracks.length - 2)
      if (currentTransition > maxTransition) {
        setTimeout(() => setCurrentTransition(maxTransition), 0)
      }
      return newTracks
    })
  }

  // Remove track A (current transition's first track)
  const handleRemoveA = () => handleRemoveTrack(currentTransition)

  // Remove track B (current transition's second track)
  const handleRemoveB = () => handleRemoveTrack(currentTransition + 1)

  // Reorder tracks via drag and drop
  const handleReorderTracks = (fromIndex, toIndex) => {
    setPlanTracks(prev => {
      const newTracks = [...prev]
      const [removed] = newTracks.splice(fromIndex, 1)
      newTracks.splice(toIndex, 0, removed)
      return newTracks
    })
  }

  // Navigate to previous transition
  const handlePrevTransition = () => {
    if (currentTransition > 0) {
      setCurrentTransition(prev => prev - 1)
    }
  }

  // Navigate to next transition
  const handleNextTransition = () => {
    if (currentTransition < planTracks.length - 2) {
      setCurrentTransition(prev => prev + 1)
    }
  }

  // Go to edit transition
  const handleEditTransition = () => {
    const trackA = planTracks[currentTransition]
    const trackB = planTracks[currentTransition + 1]
    if (trackA && trackB) {
      setTimelineTracks([
        { ...trackA, id: `${trackA.artist}-${trackA.title}-A` },
        { ...trackB, id: `${trackB.artist}-${trackB.title}-B` }
      ])
      setActiveTab('edit')
    }
  }

  // Get current pair of tracks for comparison
  const trackA = planTracks[currentTransition] || null
  const trackB = planTracks[currentTransition + 1] || null
  const analysisA = trackA?.analysis || null
  const analysisB = trackB?.analysis || null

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

  // Open track detail modal
  const openTrackDetail = async (track) => {
    // Fetch analysis if not already loaded
    let analysis = track.analysis
    if (!analysis && track.analyzed && track.filepath) {
      try {
        const res = await fetch(`/api/library/analysis?filepath=${encodeURIComponent(track.filepath)}`)
        if (res.ok) {
          analysis = await res.json()
        }
      } catch (err) {
        console.error('Failed to fetch analysis:', err)
      }
    }
    setDetailTrack({ track, analysis })
  }

  // Close track detail modal
  const closeTrackDetail = () => {
    setDetailTrack(null)
  }

  // Add track to plan from detail modal
  const handleAddFromDetail = (track) => {
    addTrackToPlan(track)
    closeTrackDetail()
  }

  // Save track metadata from edit mode
  const handleSaveTrack = async (data) => {
    try {
      const res = await fetch('/api/library/track', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (res.ok) {
        setLibraryRefresh(n => n + 1)

        // Update planTracks with new metadata
        setPlanTracks(prev => prev.map(track => {
          if (track.filepath === data.filepath) {
            return {
              ...track,
              title: data.title || track.title,
              artist: data.artist || track.artist,
              // Update analysis fields if provided
              ...(track.analysis && {
                analysis: {
                  ...track.analysis,
                  ...(data.bpm && { bpm: data.bpm }),
                  ...(data.key && { camelot: data.key }),
                }
              })
            }
          }
          return track
        }))
      }
    } catch (err) {
      console.error('Failed to save track:', err)
    }
  }

  // Reanalyze track from edit mode
  const handleReanalyzeTrack = async (filepath) => {
    try {
      const res = await fetch('/api/library/reanalyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filepath }),
      })
      if (res.ok) {
        setLibraryRefresh(n => n + 1)
      }
    } catch (err) {
      console.error('Failed to reanalyze track:', err)
    }
  }

  // Delete track from library (soft delete - removes analysis)
  const handleDeleteTrack = async (filepath) => {
    try {
      const res = await fetch(`/api/library/track?filepath=${encodeURIComponent(filepath)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setLibraryRefresh(n => n + 1)
      }
    } catch (err) {
      console.error('Failed to delete track:', err)
    }
  }

  return (
    <div className="h-screen bg-neutral-950 flex flex-col overflow-hidden">
      {/* Top Bar */}
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        planTracks={planTracks}
        currentTransition={currentTransition}
        onSelectTransition={setCurrentTransition}
        onRemoveTrack={handleRemoveTrack}
        onReorderTracks={handleReorderTracks}
        onAddTrack={addTrackToPlan}
        onTrackClick={openTrackDetail}
      />

      {/* Main layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Library */}
        <LeftSidebar
          collapsed={leftCollapsed}
          onToggle={() => setLeftCollapsed(!leftCollapsed)}
          onImportClick={() => setSpotifyModalOpen(true)}
          onAddTrack={handleAddTrack}
          onTrackClick={openTrackDetail}
          refreshTrigger={libraryRefresh}
          addButtonLabel={activeTab === 'plan' ? 'Add to Plan' : 'Add to Timeline'}
        />

        {/* Main content - Tab-based */}
        <main className="flex-1 overflow-y-auto p-4 bg-neutral-950">
          {activeTab === 'plan' ? (
            <PlanTab
              trackA={trackA}
              trackB={trackB}
              analysisA={analysisA}
              analysisB={analysisB}
              onSwap={handleSwap}
              onEditTransition={handleEditTransition}
              onRemoveA={handleRemoveA}
              onRemoveB={handleRemoveB}
              onAddTrack={addTrackToPlan}
              onTrackClick={openTrackDetail}
              // Navigation props
              currentTransition={currentTransition}
              totalTracks={planTracks.length}
              onPrevTransition={handlePrevTransition}
              onNextTransition={handleNextTransition}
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

      {/* Track Detail Modal */}
      <TrackDetailModal
        track={detailTrack?.track}
        analysis={detailTrack?.analysis}
        isOpen={!!detailTrack}
        onClose={closeTrackDetail}
        onAddToPlan={handleAddFromDetail}
        onSave={handleSaveTrack}
        onReanalyze={handleReanalyzeTrack}
        onDelete={handleDeleteTrack}
      />
    </div>
  )
}

export default App
