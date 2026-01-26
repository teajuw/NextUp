import { useState, useEffect, useRef } from 'react'
import ReactDOM from 'react-dom'
import { getCompatibilityRating, getWeightedScore } from '../utils/compatibility'

export default function TrackDetailModal({
  track,
  analysis,
  isOpen,
  onClose,
  onAddToPlan,
  onSave,
  onReanalyze,
  onDelete,
}) {
  const [isFavorite, setIsFavorite] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [suggestionsPage, setSuggestionsPage] = useState(0)
  const [suggestions, setSuggestions] = useState([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [hoveredKeyPoint, setHoveredKeyPoint] = useState(null)
  const audioRef = useRef(null)
  const fileInputRef = useRef(null)

  // Edit mode state
  const [isEditMode, setIsEditMode] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editArtist, setEditArtist] = useState('')
  const [editBpm, setEditBpm] = useState('')
  const [editKey, setEditKey] = useState('')
  const [editGenre, setEditGenre] = useState('')
  const [editSourceUrl, setEditSourceUrl] = useState('')
  const [editCoverPreview, setEditCoverPreview] = useState(null)
  const [editCoverFile, setEditCoverFile] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isReanalyzing, setIsReanalyzing] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)

  // Get colors from analysis or track
  const colors = analysis?.colors || track?.colors || {}
  const bgColor = colors.vibrant || '#525252'
  const textColor = getContrastColor(bgColor)
  const subtextColor = textColor === '#ffffff' ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)'

  // Track data
  const duration = analysis?.duration || 0
  const segments = analysis?.structure || []
  const bpm = getBpmValue(analysis)
  const camelot = analysis?.camelot || '?'
  const genre = getGenreLabel(analysis)

  // Key points for the progress bar (segment boundaries with labels)
  const keyPoints = segments
    .filter(seg => seg.start > 0)
    .map(seg => ({ time: seg.start, label: seg.label }))

  // Suggestions pagination (3 per page, 9 total for 3 refreshes)
  const suggestionsPerPage = 3
  const totalPages = Math.max(1, Math.ceil(suggestions.length / suggestionsPerPage))
  const currentSuggestions = suggestions.slice(
    suggestionsPage * suggestionsPerPage,
    (suggestionsPage + 1) * suggestionsPerPage
  )

  // Audio URL
  const audioUrl = track?.filepath
    ? `/api/library/audio?artist=${encodeURIComponent(track.artist)}&title=${encodeURIComponent(track.title)}`
    : null

  // Initialize edit fields when entering edit mode or when track changes
  useEffect(() => {
    if (isOpen && track) {
      setEditTitle(track.title || '')
      setEditArtist(track.artist || '')
      setEditBpm(bpm?.toString() || '')
      setEditKey(camelot || '')
      setEditGenre(genre || '')
      setEditSourceUrl(track.source_url || track.youtube_url || analysis?.source_url || analysis?.youtube_url || '')
      setEditCoverPreview(null)
      setEditCoverFile(null)
      setDeleteConfirm(false)
    }
  }, [isOpen, track?.filepath])

  // Fetch compatible tracks when modal opens (only in view mode)
  useEffect(() => {
    if (isOpen && track && !isEditMode && analysis) {
      setSuggestionsPage(0)
      setCurrentTime(0)
      setIsPlaying(false)
      setSuggestions([])

      const fetchSuggestions = async () => {
        if (!track.filepath) {
          setLoadingSuggestions(false)
          return
        }
        setLoadingSuggestions(true)
        try {
          const params = new URLSearchParams({
            filepath: track.filepath,
            limit: '9'
          })
          const res = await fetch(`/api/library/compatible?${params}`)
          if (res.ok) {
            const data = await res.json()
            // Sort by full weighted compatibility score (BPM 35%, Key 35%, Genre 15%, Energy 15%)
            const sorted = (data.tracks || []).sort((a, b) => {
              const scoreA = getWeightedScore(analysis, a.analysis || a)
              const scoreB = getWeightedScore(analysis, b.analysis || b)
              return scoreB - scoreA // Descending
            })
            setSuggestions(sorted)
          }
        } catch (err) {
          console.error('Failed to fetch compatible tracks:', err)
        }
        setLoadingSuggestions(false)
      }

      fetchSuggestions()
    }
  }, [isOpen, track?.filepath, isEditMode, analysis])

  // Handle audio time updates
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime)
    const handleEnded = () => {
      setIsPlaying(false)
      setCurrentTime(0)
    }
    const handlePlay = () => setIsPlaying(true)
    const handlePause = () => setIsPlaying(false)

    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
    }
  }, [audioUrl])

  // Close on escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isEditMode) {
          setIsEditMode(false)
        } else {
          onClose()
        }
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown)
      return () => document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose, isEditMode])

  // Reset edit mode when modal closes
  useEffect(() => {
    if (!isOpen) {
      setIsEditMode(false)
    }
  }, [isOpen])

  if (!isOpen || !track) return null

  // Playback controls
  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      audio.play().catch(console.error)
    } else {
      audio.pause()
    }
  }

  const seekTo = (time) => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = time
    setCurrentTime(time)
  }

  const skipToNextSection = () => {
    const nextPoint = keyPoints.find(kp => kp.time > currentTime + 0.5)
    if (nextPoint) seekTo(nextPoint.time)
  }

  const skipToPrevSection = () => {
    const prevPoints = keyPoints.filter(kp => kp.time < currentTime - 0.5)
    if (prevPoints.length > 0) seekTo(prevPoints[prevPoints.length - 1].time)
    else seekTo(0)
  }

  const handleProgressClick = (e) => {
    if (!duration) return
    const rect = e.currentTarget.getBoundingClientRect()
    const percent = (e.clientX - rect.left) / rect.width
    seekTo(percent * duration)
  }

  const handleMoreSuggestions = () => {
    setSuggestionsPage((prev) => (prev + 1) % totalPages)
  }

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Edit mode handlers
  const handleCoverClick = () => {
    if (isEditMode && fileInputRef.current) {
      fileInputRef.current.click()
    }
  }

  const handleCoverChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      setEditCoverFile(file)
      const reader = new FileReader()
      reader.onload = (e) => {
        setEditCoverPreview(e.target.result)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      await onSave?.({
        filepath: track.filepath,
        title: editTitle,
        artist: editArtist,
        bpm: editBpm ? parseFloat(editBpm) : null,
        key: editKey,
        genre: editGenre,
        source_url: editSourceUrl,
        cover_file: editCoverFile,
      })
      onClose() // Close modal to show refreshed data in library
    } catch (err) {
      console.error('Failed to save:', err)
    }
    setIsSaving(false)
  }

  const handleReanalyze = async () => {
    setIsReanalyzing(true)
    try {
      await onReanalyze?.(track.filepath)
      onClose()
    } catch (err) {
      console.error('Failed to reanalyze:', err)
    }
    setIsReanalyzing(false)
  }

  const handleDelete = async () => {
    if (!deleteConfirm) {
      setDeleteConfirm(true)
      return
    }
    try {
      await onDelete?.(track.filepath)
      onClose()
    } catch (err) {
      console.error('Failed to delete:', err)
    }
  }

  const toggleEditMode = () => {
    if (isEditMode) {
      // Reset to original values when canceling
      setEditTitle(track.title || '')
      setEditArtist(track.artist || '')
      setEditBpm(bpm?.toString() || '')
      setEditKey(camelot || '')
      setEditGenre(genre || '')
      setEditSourceUrl(track.source_url || track.youtube_url || analysis?.source_url || analysis?.youtube_url || '')
      setEditCoverPreview(null)
      setEditCoverFile(null)
      setDeleteConfirm(false)
    }
    setIsEditMode(!isEditMode)
  }

  // Input style helper
  const inputStyle = {
    backgroundColor: 'rgba(0,0,0,0.15)',
    color: textColor,
    border: `1px solid rgba(${textColor === '#ffffff' ? '255,255,255' : '0,0,0'},0.2)`,
  }

  const modalContent = (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Modal */}
      <div
        className="relative w-full max-w-xl rounded-2xl shadow-2xl"
        style={{ backgroundColor: bgColor }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hidden elements */}
        {audioUrl && <audio ref={audioRef} src={audioUrl} preload="metadata" />}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleCoverChange}
        />

        {/* Top right buttons - absolute positioned */}
        <div className="absolute top-4 right-4 flex items-center gap-1 z-10">
          {/* Edit button */}
          <button
            onClick={toggleEditMode}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
              isEditMode ? 'bg-black/30' : 'hover:bg-black/20'
            }`}
            style={{ color: isEditMode ? textColor : subtextColor }}
            title={isEditMode ? 'Cancel edit' : 'Edit track'}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          </button>

          {/* Favorite button - hidden in edit mode */}
          {!isEditMode && (
            <button
              onClick={() => setIsFavorite(!isFavorite)}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-black/20"
              style={{ color: isFavorite ? '#fbbf24' : subtextColor }}
              title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            >
              <svg className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
              </svg>
            </button>
          )}

          {/* Close button */}
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-black/20"
            style={{ color: subtextColor }}
            title="Close"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Header */}
        <div className="p-6 pb-4">
          <div className="flex gap-5">
            {/* Album cover */}
            <div
              className={`w-24 h-24 flex-shrink-0 relative ${isEditMode ? 'cursor-pointer group' : ''}`}
              onClick={handleCoverClick}
            >
              {(editCoverPreview || track.cover_url) ? (
                <img
                  src={editCoverPreview || track.cover_url}
                  alt=""
                  className="w-24 h-24 rounded-xl object-cover shadow-lg"
                  crossOrigin="anonymous"
                />
              ) : (
                <div
                  className="w-24 h-24 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}
                >
                  <svg className="w-10 h-10" style={{ color: subtextColor }} fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
                  </svg>
                </div>
              )}
              {/* Edit overlay */}
              {isEditMode && (
                <div className="absolute inset-0 rounded-xl bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              )}
            </div>

            {/* Track info - with right padding to avoid buttons */}
            <div className="flex-1 min-w-0 pt-1 pr-24">
              {isEditMode ? (
                <>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Title"
                    className="w-full text-xl font-bold rounded-lg px-2 py-1 mb-1 outline-none focus:ring-2 focus:ring-white/30"
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    value={editArtist}
                    onChange={(e) => setEditArtist(e.target.value)}
                    placeholder="Artist"
                    className="w-full text-base rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-white/30"
                    style={inputStyle}
                  />
                  <div className="flex items-center gap-2 mt-2">
                    <input
                      type="text"
                      value={editBpm}
                      onChange={(e) => setEditBpm(e.target.value)}
                      placeholder="BPM"
                      className="w-16 text-sm font-mono rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-white/30"
                      style={inputStyle}
                    />
                    <input
                      type="text"
                      value={editKey}
                      onChange={(e) => setEditKey(e.target.value)}
                      placeholder="Key"
                      className="w-14 text-sm font-mono rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-white/30"
                      style={inputStyle}
                    />
                    <input
                      type="text"
                      value={editGenre}
                      onChange={(e) => setEditGenre(e.target.value)}
                      placeholder="Genre"
                      className="flex-1 text-sm rounded-lg px-2 py-1 outline-none focus:ring-2 focus:ring-white/30"
                      style={inputStyle}
                    />
                  </div>
                </>
              ) : (
                <>
                  <h2
                    className="text-xl font-bold truncate"
                    style={{ color: textColor }}
                  >
                    {track.title}
                  </h2>
                  <p
                    className="text-base mt-0.5 truncate"
                    style={{ color: subtextColor }}
                  >
                    {track.artist}
                  </p>
                  <div className="flex items-center gap-2 mt-3 text-sm" style={{ color: subtextColor }}>
                    {bpm && <span className="font-mono">{bpm} BPM</span>}
                    <span style={{ opacity: 0.5 }}>·</span>
                    <span className="font-mono">{camelot}</span>
                    {genre && (
                      <>
                        <span style={{ opacity: 0.5 }}>·</span>
                        <span>{genre}</span>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mini Player */}
        <div className="px-6 pt-2 pb-4">
          {/* Progress bar with key points */}
          <div className="relative mb-2">
            {/* Tooltip for hovered key point */}
            {hoveredKeyPoint && (
              <div
                className="absolute -top-6 px-2 py-0.5 rounded text-[10px] font-medium pointer-events-none whitespace-nowrap z-10 uppercase tracking-wide"
                style={{
                  left: `${(hoveredKeyPoint.time / duration) * 100}%`,
                  transform: 'translateX(-50%)',
                  backgroundColor: textColor,
                  color: bgColor,
                }}
              >
                {hoveredKeyPoint.label}
              </div>
            )}

            {/* Track bar */}
            <div
              className="relative h-1.5 rounded-full cursor-pointer"
              style={{ backgroundColor: 'rgba(0,0,0,0.25)' }}
              onClick={handleProgressClick}
            >
              {/* Progress fill */}
              <div
                className="absolute top-0 left-0 h-full rounded-full pointer-events-none transition-all duration-100"
                style={{
                  width: duration ? `${(currentTime / duration) * 100}%` : '0%',
                  backgroundColor: textColor,
                }}
              />
              {/* Key point markers */}
              {keyPoints.map((kp, i) => (
                <div
                  key={i}
                  className="absolute top-1/2 w-3 h-3 rounded-full cursor-pointer transition-transform hover:scale-125"
                  style={{
                    left: `${(kp.time / duration) * 100}%`,
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: currentTime >= kp.time ? textColor : 'rgba(0,0,0,0.3)',
                    border: `2px solid ${textColor}`,
                    opacity: currentTime >= kp.time ? 1 : 0.6,
                  }}
                  onMouseEnter={() => setHoveredKeyPoint(kp)}
                  onMouseLeave={() => setHoveredKeyPoint(null)}
                  onClick={(e) => {
                    e.stopPropagation()
                    seekTo(kp.time)
                  }}
                />
              ))}
            </div>
          </div>

          {/* Controls row */}
          <div className="flex items-center justify-between">
            {/* Time */}
            <span className="text-xs font-mono tabular-nums" style={{ color: subtextColor }}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>

            {/* Transport controls */}
            <div className="flex items-center gap-1">
              <button
                onClick={skipToPrevSection}
                className="p-1 rounded-full transition-colors hover:bg-black/15"
                style={{ color: subtextColor }}
                title="Previous section"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M11 18V6l-8.5 6 8.5 6zm.5-6l8.5 6V6l-8.5 6z" />
                </svg>
              </button>

              <button
                onClick={togglePlay}
                className="p-1 rounded-full transition-colors hover:bg-black/15"
                style={{ color: textColor }}
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>

              <button
                onClick={skipToNextSection}
                className="p-1 rounded-full transition-colors hover:bg-black/15"
                style={{ color: subtextColor }}
                title="Next section"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M4 18l8.5-6L4 6v12zm9-12v12l8.5-6L13 6z" />
                </svg>
              </button>
            </div>

            {/* Volume (placeholder) */}
            <button
              className="p-1 rounded-full transition-colors hover:bg-black/15"
              style={{ color: subtextColor }}
              title="Volume"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content Section - switches between compatible tracks and edit actions */}
        <div className="px-6 pb-3">
          {isEditMode ? (
            /* Edit Mode Actions */
            <div className="space-y-2">
              <h3
                className="text-xs font-semibold uppercase tracking-wider mb-2"
                style={{ color: subtextColor }}
              >
                Track Settings
              </h3>

              {/* Source URL */}
              <div
                className="flex items-center gap-3 p-3 rounded-xl"
                style={{ backgroundColor: 'rgba(0,0,0,0.1)' }}
              >
                <svg className="w-5 h-5 flex-shrink-0" style={{ color: subtextColor }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <input
                  type="text"
                  value={editSourceUrl}
                  onChange={(e) => setEditSourceUrl(e.target.value)}
                  placeholder="YouTube URL"
                  className="flex-1 text-sm rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-white/30"
                  style={inputStyle}
                />
              </div>

              {/* Reanalyze */}
              <button
                onClick={handleReanalyze}
                disabled={isReanalyzing}
                className="w-full flex items-center gap-3 p-3 rounded-xl transition-all hover:scale-[1.01] active:scale-[0.99]"
                style={{ backgroundColor: 'rgba(0,0,0,0.1)' }}
              >
                <svg
                  className={`w-5 h-5 flex-shrink-0 ${isReanalyzing ? 'animate-spin' : ''}`}
                  style={{ color: subtextColor }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="text-sm font-medium" style={{ color: textColor }}>
                  {isReanalyzing ? 'Reanalyzing...' : 'Reanalyze Track'}
                </span>
              </button>

              {/* Delete */}
              <button
                onClick={handleDelete}
                className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all hover:scale-[1.01] active:scale-[0.99] ${
                  deleteConfirm ? 'ring-2 ring-red-500' : ''
                }`}
                style={{
                  backgroundColor: deleteConfirm ? 'rgba(239,68,68,0.2)' : 'rgba(0,0,0,0.1)',
                }}
              >
                <svg
                  className="w-5 h-5 flex-shrink-0"
                  style={{ color: deleteConfirm ? '#ef4444' : subtextColor }}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                <span
                  className="text-sm font-medium"
                  style={{ color: deleteConfirm ? '#ef4444' : textColor }}
                >
                  {deleteConfirm ? 'Click again to confirm' : 'Remove from Library'}
                </span>
              </button>
            </div>
          ) : (
            /* View Mode - Compatible Tracks */
            <>
              <div className="flex items-center justify-between mb-2">
                <h3
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: subtextColor }}
                >
                  Compatible Tracks
                </h3>
                {suggestions.length > suggestionsPerPage && (
                  <button
                    onClick={handleMoreSuggestions}
                    className="flex items-center gap-1 text-xs transition-colors hover:opacity-80"
                    style={{ color: subtextColor }}
                  >
                    <span>{suggestionsPage + 1} / {totalPages}</span>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                )}
              </div>

              {/* Loading state */}
              {loadingSuggestions ? (
                <div
                  className="flex items-center justify-center py-8 rounded-xl"
                  style={{ backgroundColor: 'rgba(0,0,0,0.1)' }}
                >
                  <div className="flex items-center gap-2" style={{ color: subtextColor }}>
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm">Finding compatible tracks...</span>
                  </div>
                </div>
              ) : !analysis ? (
                <div
                  className="flex flex-col items-center justify-center py-8 rounded-xl text-sm gap-2"
                  style={{ backgroundColor: 'rgba(0,0,0,0.1)', color: subtextColor }}
                >
                  <span>Track not yet analyzed</span>
                  <button
                    onClick={toggleEditMode}
                    className="text-xs px-3 py-1 rounded-lg transition-colors hover:bg-black/10"
                    style={{ color: textColor }}
                  >
                    Open edit mode to reanalyze
                  </button>
                </div>
              ) : suggestions.length === 0 ? (
                <div
                  className="flex items-center justify-center py-8 rounded-xl text-sm"
                  style={{ backgroundColor: 'rgba(0,0,0,0.1)', color: subtextColor }}
                >
                  No compatible tracks found
                </div>
              ) : (
                <div className="space-y-1.5">
                  {currentSuggestions.map((suggestion, idx) => {
                    const suggestionBpm = getBpmValue(suggestion.analysis || suggestion)
                    const suggestionCamelot = suggestion.analysis?.camelot || suggestion.camelot || '?'
                    const rating = getCompatibilityRating(analysis, suggestion.analysis || suggestion)
                    const ratingConfig = {
                      good: { icon: '✓', color: '#34d399' },
                      neutral: { icon: '~', color: subtextColor },
                      bad: { icon: '✗', color: '#f87171' },
                    }
                    const { icon: ratingIcon, color: ratingColor } = rating ? ratingConfig[rating] : ratingConfig.neutral

                    const handleAddCompatible = () => {
                      onAddToPlan?.(suggestion)
                      onClose()
                    }

                    return (
                      <button
                        key={suggestion.filepath || idx}
                        onClick={handleAddCompatible}
                        className="w-full flex items-center gap-3 p-2 rounded-xl transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer text-left"
                        style={{
                          backgroundColor: 'rgba(0,0,0,0.1)',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.backgroundColor = textColor === '#ffffff' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.1)'
                        }}
                        title="Add to plan"
                      >
                        {/* Mini cover */}
                        <div
                          className="w-10 h-10 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden"
                          style={{ backgroundColor: 'rgba(0,0,0,0.2)' }}
                        >
                          {suggestion.cover_url ? (
                            <img src={suggestion.cover_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <svg className="w-5 h-5" style={{ color: subtextColor }} fill="currentColor" viewBox="0 0 24 24">
                              <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
                            </svg>
                          )}
                        </div>

                        {/* Track info */}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate" style={{ color: textColor }}>
                            {suggestion.title}
                          </div>
                          <div className="text-xs truncate" style={{ color: subtextColor }}>
                            {suggestion.artist}
                          </div>
                        </div>

                        {/* BPM + Key */}
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span
                            className="text-xs font-mono px-1.5 py-0.5 rounded"
                            style={{ backgroundColor: 'rgba(0,0,0,0.2)', color: subtextColor }}
                          >
                            {suggestionBpm || '?'}
                          </span>
                          <span
                            className="text-xs font-mono px-1.5 py-0.5 rounded"
                            style={{ backgroundColor: 'rgba(0,0,0,0.2)', color: subtextColor }}
                          >
                            {suggestionCamelot}
                          </span>
                        </div>

                        {/* Compatibility indicator */}
                        <span
                          className="w-6 h-6 flex items-center justify-center text-sm font-bold flex-shrink-0"
                          style={{ color: ratingColor }}
                        >
                          {ratingIcon}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Button */}
        <div className="px-6 pb-6">
          {isEditMode ? (
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="w-full py-3 rounded-xl font-medium transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
              style={{
                backgroundColor: textColor === '#ffffff' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)',
                color: textColor,
              }}
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          ) : (
            <button
              onClick={() => {
                onAddToPlan?.(track)
                onClose()
              }}
              className="w-full py-3 rounded-xl font-medium transition-all hover:scale-[1.01] active:scale-[0.99]"
              style={{
                backgroundColor: textColor === '#ffffff' ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)',
                color: textColor,
              }}
            >
              Add to Prep
            </button>
          )}
        </div>
      </div>
    </div>
  )

  return ReactDOM.createPortal(modalContent, document.body)
}

// Helper: Get BPM value from analysis
function getBpmValue(analysis) {
  if (!analysis?.bpm) return null
  if (typeof analysis.bpm === 'object') {
    return Math.round(analysis.bpm.allin1 || analysis.bpm.essentia)
  }
  return Math.round(analysis.bpm)
}

// Helper: Get genre label from analysis
function getGenreLabel(analysis) {
  if (!analysis?.genres?.[0]) return null
  const genre = analysis.genres[0]
  const label = typeof genre === 'string' ? genre : genre.label
  return label?.replace(' music', '')
}

// Helper: Get contrast color for text
function getContrastColor(hexColor) {
  if (!hexColor) return '#ffffff'

  // Handle rgb() format
  if (hexColor.startsWith('rgb')) {
    const match = hexColor.match(/\d+/g)
    if (match) {
      const [r, g, b] = match.map(Number)
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
      return luminance > 0.5 ? '#000000' : '#ffffff'
    }
  }

  // Handle hex format
  const hex = hexColor.replace('#', '')
  if (hex.length !== 6) return '#ffffff'

  const r = parseInt(hex.substr(0, 2), 16)
  const g = parseInt(hex.substr(2, 2), 16)
  const b = parseInt(hex.substr(4, 2), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.5 ? '#000000' : '#ffffff'
}
