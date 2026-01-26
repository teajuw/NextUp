import { useState, useEffect, useRef } from 'react'
import WaveSurfer from 'wavesurfer.js'

export default function TrackCard({
  track,
  analysis,
  isTrackB = false,
  onPlay,
  onPause,
  onRemove,
  onTrackClick,
}) {
  const containerRef = useRef(null)
  const wavesurferRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [loading, setLoading] = useState(true)
  const [volume, setVolume] = useState(80)
  const [showVolumeSlider, setShowVolumeSlider] = useState(false)
  const [hoverInfo, setHoverInfo] = useState(null) // { type, time, clientX, clientY, label }
  const [hasPlayed, setHasPlayed] = useState(false)

  // Get colors from analysis or track object (extracted on backend) or use defaults
  const colors = analysis?.colors || track?.colors || {}

  // Use vibrant for background, calculate if we need light or dark text
  const bgColor = colors.vibrant || '#525252'
  const textColor = getContrastColor(bgColor)
  const subtextColor = textColor === '#ffffff' ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)'

  // Accent for waveform progress
  const accentColor = colors.dominant || '#22c55e'

  const segments = analysis?.structure || []
  const downbeats = analysis?.downbeats || []
  const trackDuration = analysis?.duration || duration

  // Build audio URL
  const audioUrl = track?.filepath
    ? `/api/library/audio?artist=${encodeURIComponent(track.artist)}&title=${encodeURIComponent(track.title)}`
    : null

  // Reset state when track changes
  useEffect(() => {
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    setLoading(true)
    setHasPlayed(false)
  }, [audioUrl])

  // Initialize WaveSurfer
  useEffect(() => {
    if (!containerRef.current || !audioUrl) return

    setLoading(true)
    let ws = null
    let destroyed = false

    const initWaveSurfer = async () => {
      ws = WaveSurfer.create({
        container: containerRef.current,
        waveColor: 'rgba(255,255,255,0.3)',
        progressColor: accentColor,
        cursorColor: 'transparent', // We use our own scrub indicator
        barWidth: 2,
        barGap: 1,
        barRadius: 2,
        height: 80,
        normalize: true,
      })

      ws.on('ready', () => {
        if (destroyed) return
        setDuration(ws.getDuration())
        setLoading(false)
        ws.setVolume(volume / 100)
      })

      ws.on('error', (err) => {
        if (destroyed) return
        if (!err.message?.includes('aborted')) {
          console.error('WaveSurfer error:', err)
        }
        setLoading(false)
      })

      ws.on('audioprocess', () => {
        if (destroyed) return
        setCurrentTime(ws.getCurrentTime())
      })

      ws.on('seeking', () => {
        if (destroyed) return
        setCurrentTime(ws.getCurrentTime())
      })

      ws.on('play', () => {
        if (destroyed) return
        setIsPlaying(true)
        onPlay?.()
      })

      ws.on('pause', () => {
        if (destroyed) return
        setIsPlaying(false)
        onPause?.()
      })

      wavesurferRef.current = ws

      try {
        await ws.load(audioUrl)
      } catch (err) {
        if (!destroyed && !err.message?.includes('aborted')) {
          console.error('Failed to load audio:', err)
          setLoading(false)
        }
      }
    }

    initWaveSurfer()

    return () => {
      destroyed = true
      if (ws) {
        try {
          ws.destroy()
        } catch (e) {
          // Ignore cleanup errors
        }
      }
    }
  }, [audioUrl])

  // Update volume
  useEffect(() => {
    if (wavesurferRef.current) {
      wavesurferRef.current.setVolume(volume / 100)
    }
  }, [volume])

  const togglePlay = () => {
    wavesurferRef.current?.playPause()
  }

  // Format time display
  const formatTime = (seconds) => {
    if (!seconds) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Get BPM value
  const getBpm = () => {
    if (!analysis) return null
    if (typeof analysis.bpm === 'object') {
      return Math.round(analysis.bpm.allin1 || analysis.bpm.essentia)
    }
    return Math.round(analysis.bpm)
  }

  // Get key display
  const getKey = () => {
    if (!analysis) return null
    return analysis.camelot || `${analysis.key} ${analysis.mode}`
  }

  // Get average energy (0-100 scale)
  const getEnergy = () => {
    if (!analysis?.stem_energy) return null
    const energies = Object.values(analysis.stem_energy)
      .flatMap(stem => Object.values(stem))
    if (energies.length === 0) return null
    const avg = energies.reduce((a, b) => a + b, 0) / energies.length
    return Math.round(avg * 100)
  }

  // Get primary genre
  const getGenre = () => {
    if (!analysis?.genres?.[0]) return null
    const genre = analysis.genres[0]
    const label = typeof genre === 'string' ? genre : genre.label
    return label?.replace(' music', '')
  }

  // Empty state - same size as filled card
  if (!track) {
    return (
      <div className="flex-1 rounded-lg border border-neutral-700/50 border-dashed bg-neutral-800/30 flex items-center justify-center">
        <span className="text-neutral-600 text-sm">Add a track from the library</span>
      </div>
    )
  }

  return (
    <div
      className="flex-1 rounded-lg overflow-hidden transition-colors flex flex-col"
      style={{ backgroundColor: bgColor }}
    >
      {/* Header: Metadata + Controls */}
      <div className="p-3 flex items-start justify-between">
        {/* Left: Cover + Info */}
        <div className="flex gap-3 flex-1 min-w-0">
          {/* Album Cover */}
          {track?.cover_url && (
            <img
              src={track.cover_url}
              alt=""
              className="w-14 h-14 rounded object-cover flex-shrink-0 shadow-lg cursor-pointer hover:ring-2 hover:ring-white/30 transition-all"
              crossOrigin="anonymous"
              onClick={() => onTrackClick?.({ ...track, analysis })}
              title="Click for details"
            />
          )}

          {/* Track Info */}
          <div className="flex flex-col justify-center min-w-0 flex-1">
            <div className="font-medium text-sm truncate" style={{ color: textColor }}>
              {track?.title || 'Unknown Track'}
            </div>
            <div className="text-xs truncate" style={{ color: subtextColor }}>
              {track?.artist || '—'}
            </div>

            {/* Stats Row */}
            {analysis && (
              <div className="flex items-center gap-2 mt-1.5 text-xs flex-wrap" style={{ color: subtextColor }}>
                <span className="font-mono">
                  {getBpm()} BPM
                </span>
                <span style={{ opacity: 0.5 }}>·</span>
                <span className="font-mono">
                  {getKey()}
                </span>
                {getEnergy() !== null && (
                  <>
                    <span style={{ opacity: 0.5 }}>·</span>
                    <span className="font-mono">{getEnergy()}%</span>
                  </>
                )}
                {getGenre() && (
                  <>
                    <span style={{ opacity: 0.5 }}>·</span>
                    <span>{getGenre()}</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Playback Controls */}
        <div className="flex items-center gap-1 flex-shrink-0 ml-2">
          {/* Current Time / Duration */}
          <span className="text-[11px] font-mono text-right mr-1" style={{ color: subtextColor }}>
            {formatTime(currentTime)} / {formatTime(duration || analysis?.duration || 0)}
          </span>

          {/* Play/Pause Button */}
          <button
            onClick={() => {
              togglePlay()
              if (!hasPlayed) setHasPlayed(true)
            }}
            className="w-8 h-8 rounded-md flex items-center justify-center transition-all hover:scale-105"
            style={{
              backgroundColor: 'rgba(0,0,0,0.3)',
              color: textColor
            }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="4" width="4" height="16" />
                <rect x="14" y="4" width="4" height="16" />
              </svg>
            ) : (
              <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>

          {/* Volume Control */}
          <div className="relative">
            <button
              onClick={() => setShowVolumeSlider(!showVolumeSlider)}
              className="w-8 h-8 rounded-md flex items-center justify-center transition-colors"
              style={{
                backgroundColor: 'rgba(0,0,0,0.2)',
                color: subtextColor
              }}
              title="Volume"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                {volume === 0 ? (
                  <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/>
                ) : volume < 50 ? (
                  <path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"/>
                ) : (
                  <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
                )}
              </svg>
            </button>

            {/* Volume Slider Popup */}
            {showVolumeSlider && (
              <div
                className="absolute top-full right-0 mt-1 p-2 bg-neutral-800 rounded-lg border border-neutral-700 shadow-lg z-10"
                onMouseLeave={() => setShowVolumeSlider(false)}
              >
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="w-20 h-1 accent-neutral-400"
                />
              </div>
            )}
          </div>

          {/* Remove Button */}
          {onRemove && (
            <button
              onClick={onRemove}
              className="w-8 h-8 rounded-md flex items-center justify-center transition-colors hover:bg-red-500/30"
              style={{
                backgroundColor: 'rgba(0,0,0,0.2)',
                color: subtextColor
              }}
              title="Remove track"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Waveform Area - takes bottom portion of card */}
      <div className="px-3 pb-3 flex-1 flex flex-col">
        {/* Floating tooltip - fixed position, follows mouse */}
        {hoverInfo && (
          <div
            className="fixed z-50 pointer-events-none"
            style={{
              left: hoverInfo.clientX + 12,
              top: hoverInfo.clientY - 28,
            }}
          >
            <div className="px-1.5 py-0.5 bg-black/90 rounded text-[10px] font-mono text-white shadow-lg whitespace-nowrap">
              {hoverInfo.type === 'waveform' && formatTime(hoverInfo.time)}
              {hoverInfo.type === 'bar' && hoverInfo.label}
              {hoverInfo.type === 'section' && hoverInfo.label}
            </div>
          </div>
        )}

        {/* Combined waveform + bars + segments - unified block with scrub indicator */}
        <div
          className="relative flex-1 flex flex-col rounded overflow-hidden"
          onMouseLeave={() => setHoverInfo(null)}
        >
          {/* Scrub position indicator - spans all bars */}
          {duration > 0 && (
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white z-20 pointer-events-none"
              style={{ left: `${(currentTime / duration) * 100}%` }}
            />
          )}

          {/* Bar lines - TOP (clickable for scrubbing) */}
          <div
            className="relative h-4 bg-black/30 border-b border-white/10 cursor-pointer"
            onClick={(e) => {
              if (!wavesurferRef.current || !trackDuration) return
              const rect = e.currentTarget.getBoundingClientRect()
              const percent = (e.clientX - rect.left) / rect.width
              wavesurferRef.current.seekTo(percent)
            }}
          >
            {trackDuration > 0 && downbeats.map((time, i) => {
              const isPhrase8 = i % 8 === 0
              const isPhrase4 = i % 4 === 0 && !isPhrase8
              const isPhraseMarker = isPhrase8 || isPhrase4

              // All same color - differentiated by height only
              const barColor = 'bg-white/30'
              // 8th = full, 4th = half (top-aligned), regular = quarter (top-aligned)
              const height = isPhrase8 ? 'h-full' : isPhrase4 ? 'h-1/2' : 'h-1/4'

              // Calculate phrase number (8-bar phrases)
              const phraseNum = Math.floor(i / 8) + 1

              // Phrase markers (4th/8th) are interactive
              if (isPhraseMarker) {
                // 8-bar = start of phrase, 4-bar (not 8) = mid phrase
                const label = isPhrase8
                  ? `Phrase ${phraseNum} · start`
                  : `Phrase ${phraseNum} · mid`

                return (
                  <div
                    key={`db-${i}`}
                    className="absolute top-0 bottom-0 w-6 -translate-x-1/2 cursor-pointer flex items-start"
                    style={{ left: `${(time / trackDuration) * 100}%` }}
                    onClick={(e) => {
                      e.stopPropagation()
                      e.preventDefault()
                      if (wavesurferRef.current && trackDuration) {
                        wavesurferRef.current.seekTo(time / trackDuration)
                      }
                    }}
                    onMouseEnter={(e) => {
                      setHoverInfo({
                        type: 'bar',
                        time,
                        clientX: e.clientX,
                        clientY: e.clientY,
                        label
                      })
                    }}
                    onMouseLeave={() => setHoverInfo(null)}
                  >
                    {/* Visual line - top aligned */}
                    <div className={`w-0.5 ${height} ${barColor} hover:bg-white/60 transition-colors duration-100 mx-auto`} />
                  </div>
                )
              }

              // Regular bars - quarter height, top aligned
              return (
                <div
                  key={`db-${i}`}
                  className={`absolute top-0 w-0.5 ${height} ${barColor} pointer-events-none`}
                  style={{ left: `${(time / trackDuration) * 100}%` }}
                />
              )
            })}
          </div>

          {/* Waveform container - MIDDLE (expanded, clickable for scrubbing) */}
          <div
            className="bg-black/20 relative flex-1 flex items-center cursor-pointer"
            onClick={(e) => {
              if (!wavesurferRef.current || !trackDuration) return
              const rect = e.currentTarget.getBoundingClientRect()
              const percent = (e.clientX - rect.left) / rect.width
              wavesurferRef.current.seekTo(percent)
            }}
            onMouseMove={(e) => {
              if (!trackDuration) return
              const rect = e.currentTarget.getBoundingClientRect()
              const percent = (e.clientX - rect.left) / rect.width
              setHoverInfo({
                type: 'waveform',
                time: percent * trackDuration,
                clientX: e.clientX,
                clientY: e.clientY,
                label: null
              })
            }}
          >
            {/* Loading state */}
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30 z-10">
                <div className="w-5 h-5 border-2 border-white/50 border-t-transparent rounded-full animate-spin" />
              </div>
            )}

            {/* WaveSurfer container */}
            <div ref={containerRef} className="w-full pointer-events-none" />
          </div>

          {/* Segment labels - BOTTOM (clickable for scrubbing) */}
          {segments.length > 0 && duration > 0 && (
            <div
              className="relative h-5 bg-black/30 border-t border-white/10 cursor-pointer"
              onClick={(e) => {
                if (!wavesurferRef.current || !trackDuration) return
                const rect = e.currentTarget.getBoundingClientRect()
                const percent = (e.clientX - rect.left) / rect.width
                wavesurferRef.current.seekTo(percent)
              }}
            >
              {/* Segment labels with integrated dividers */}
              <div className="absolute inset-0 flex">
                {segments.map((seg, i) => {
                  const nextSeg = segments[i + 1]
                  const sameAsNext = nextSeg && seg.label === nextSeg.label
                  const isDifferentTransition = nextSeg && !sameAsNext

                  return (
                    <div
                      key={i}
                      className="h-full flex items-center justify-center text-[9px] uppercase tracking-wider relative"
                      style={{
                        width: `${((seg.end - seg.start) / duration) * 100}%`,
                        color: textColor,
                        opacity: 0.8,
                      }}
                    >
                      <span className="truncate px-1 pointer-events-none">{seg.label}</span>

                      {/* Divider at end of segment */}
                      {i < segments.length - 1 && (
                        isDifferentTransition ? (
                          // Full height divider for different transitions - clickable
                          <div
                            className="absolute right-0 top-0 bottom-0 w-10 cursor-pointer z-20 flex items-center justify-center translate-x-1/2"
                            onClick={(e) => {
                              e.stopPropagation()
                              e.preventDefault()
                              if (wavesurferRef.current && trackDuration) {
                                wavesurferRef.current.seekTo(nextSeg.start / trackDuration)
                              }
                            }}
                            onMouseEnter={(e) => {
                              setHoverInfo({
                                type: 'section',
                                time: nextSeg.start,
                                clientX: e.clientX,
                                clientY: e.clientY,
                                label: `${seg.label} → ${nextSeg.label}`
                              })
                            }}
                            onMouseLeave={() => setHoverInfo(null)}
                          >
                            {/* Visual line - full height, matches bar opacity */}
                            <div className="w-0.5 h-full bg-white/30 hover:bg-white/60 transition-colors duration-100" />
                          </div>
                        ) : (
                          // Half height divider for same-label - bottom aligned, still clickable
                          <div
                            className="absolute right-0 top-0 bottom-0 w-10 cursor-pointer z-20 flex items-end justify-center translate-x-1/2"
                            onClick={(e) => {
                              e.stopPropagation()
                              e.preventDefault()
                              if (wavesurferRef.current && trackDuration) {
                                wavesurferRef.current.seekTo(nextSeg.start / trackDuration)
                              }
                            }}
                            onMouseEnter={(e) => {
                              setHoverInfo({
                                type: 'section',
                                time: nextSeg.start,
                                clientX: e.clientX,
                                clientY: e.clientY,
                                label: `${seg.label} → ${nextSeg.label}`
                              })
                            }}
                            onMouseLeave={() => setHoverInfo(null)}
                          >
                            {/* Visual line - half height, bottom aligned */}
                            <div className="w-0.5 h-1/2 bg-white/30 hover:bg-white/60 transition-colors duration-100" />
                          </div>
                        )
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Calculate contrasting text color based on background luminance
function getContrastColor(hexColor) {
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
  const r = parseInt(hex.substr(0, 2), 16)
  const g = parseInt(hex.substr(2, 2), 16)
  const b = parseInt(hex.substr(4, 2), 16)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  return luminance > 0.5 ? '#000000' : '#ffffff'
}
