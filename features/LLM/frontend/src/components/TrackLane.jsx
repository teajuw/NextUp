import { useEffect, useRef, useState } from 'react'
import WaveSurfer from 'wavesurfer.js'

export default function TrackLane({
  track,
  artist,
  title,
  deck, // 'A' or 'B'
  audioUrl,
  onRemove,
  analyzing = false,
  masterVolume = 100,
}) {
  const containerRef = useRef(null)
  const wavesurferRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [volume, setVolume] = useState(100)

  const segments = track?.structure || []
  const deckColor = deck === 'A' ? 'blue' : 'orange'

  useEffect(() => {
    // Don't try to load waveform while still analyzing
    if (analyzing || !containerRef.current || !audioUrl) return

    setLoading(true)
    setError(null)

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: '#4a4a4a',
      progressColor: deck === 'A' ? '#3b82f6' : '#f97316',
      cursorColor: '#fff',
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      height: 60,
      normalize: true,
    })

    ws.load(audioUrl)

    ws.on('ready', () => {
      setDuration(ws.getDuration())
      setLoading(false)
    })

    ws.on('error', (err) => {
      console.error('WaveSurfer error:', err)
      setError('Failed to load audio')
      setLoading(false)
    })

    ws.on('audioprocess', () => {
      setCurrentTime(ws.getCurrentTime())
    })

    ws.on('seeking', () => {
      setCurrentTime(ws.getCurrentTime())
    })

    ws.on('play', () => setIsPlaying(true))
    ws.on('pause', () => setIsPlaying(false))

    wavesurferRef.current = ws

    return () => ws.destroy()
  }, [audioUrl, deck, analyzing])

  const togglePlay = () => {
    wavesurferRef.current?.playPause()
  }

  const handleVolumeChange = (e) => {
    const value = parseInt(e.target.value)
    setVolume(value)
    if (wavesurferRef.current) {
      wavesurferRef.current.setVolume((value / 100) * (masterVolume / 100))
    }
  }

  // Update volume when master changes
  useEffect(() => {
    if (wavesurferRef.current) {
      wavesurferRef.current.setVolume((volume / 100) * (masterVolume / 100))
    }
  }, [masterVolume, volume])

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Find current segment
  const currentSegment = segments.find(
    (s) => currentTime >= s.start && currentTime < s.end
  )

  return (
    <div className={`bg-neutral-900 border rounded-lg overflow-hidden ${
      deck === 'A' ? 'border-blue-500/30' : 'border-orange-500/30'
    }`}>
      {/* Header */}
      <div className={`flex items-center gap-3 px-4 py-2 border-b ${
        deck === 'A' ? 'bg-blue-500/10 border-blue-500/20' : 'bg-orange-500/10 border-orange-500/20'
      }`}>
        {/* Deck indicator */}
        <div className={`w-8 h-8 rounded flex items-center justify-center font-bold ${
          deck === 'A' ? 'bg-blue-600 text-white' : 'bg-orange-600 text-white'
        }`}>
          {deck}
        </div>

        {/* Track info */}
        <div className="flex-1 min-w-0">
          <div className="font-medium text-white truncate">
            {title || track?.filename || 'Unknown Track'}
          </div>
          <div className="text-sm text-neutral-400 truncate">
            {artist || 'Unknown Artist'}
          </div>
        </div>

        {/* Metadata badges */}
        {track?.bpm && (
          <div className="px-2 py-1 bg-neutral-800 rounded text-xs text-neutral-300">
            {Math.round(track.bpm.allin1 || track.bpm)} BPM
          </div>
        )}
        {track?.camelot && (
          <div className="px-2 py-1 bg-neutral-800 rounded text-xs text-neutral-300">
            {track.camelot}
          </div>
        )}

        {/* Remove button */}
        <button
          onClick={onRemove}
          className="p-2 hover:bg-neutral-800 rounded transition-colors text-neutral-500 hover:text-red-400"
          title="Remove from timeline"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="p-4">
        {analyzing ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin mr-3" />
            <span className="text-neutral-400">Analyzing track...</span>
          </div>
        ) : error ? (
          <div className="flex items-center justify-center py-8 text-red-400">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{error}</span>
          </div>
        ) : (
          <>
            {/* Segment markers */}
            {segments.length > 0 && duration > 0 && (
              <div className="relative h-5 mb-2 rounded overflow-hidden">
                {segments.map((segment, i) => (
                  <div
                    key={i}
                    className="absolute h-full flex items-center justify-center text-[10px] uppercase tracking-wider"
                    style={{
                      left: `${(segment.start / duration) * 100}%`,
                      width: `${((segment.end - segment.start) / duration) * 100}%`,
                      backgroundColor: getSegmentColor(segment.label),
                    }}
                  >
                    <span className="text-white/80 truncate px-1">{segment.label}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Waveform */}
            <div className="relative">
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-neutral-900/80">
                  <div className="w-5 h-5 border-2 border-neutral-500 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
              <div ref={containerRef} className="w-full" />
            </div>

            {/* Controls */}
            <div className="flex items-center gap-3 mt-3">
              {/* Play/Pause */}
              <button
                onClick={togglePlay}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                  deck === 'A'
                    ? 'bg-blue-600 hover:bg-blue-500'
                    : 'bg-orange-600 hover:bg-orange-500'
                }`}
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

              {/* Time */}
              <div className="text-sm text-neutral-400 font-mono tabular-nums">
                {formatTime(currentTime)} / {formatTime(duration)}
              </div>

              {/* Current segment */}
              {currentSegment && (
                <div
                  className="px-2 py-1 rounded text-xs uppercase tracking-wider"
                  style={{ backgroundColor: getSegmentColor(currentSegment.label) }}
                >
                  {currentSegment.label}
                </div>
              )}

              {/* Spacer */}
              <div className="flex-1" />

              {/* Volume Control */}
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-neutral-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/>
                </svg>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={volume}
                  onChange={handleVolumeChange}
                  className={`w-20 h-2 rounded-full appearance-none cursor-pointer
                    [&::-webkit-slider-thumb]:appearance-none
                    [&::-webkit-slider-thumb]:w-4
                    [&::-webkit-slider-thumb]:h-4
                    [&::-webkit-slider-thumb]:rounded-full
                    [&::-webkit-slider-thumb]:transition-colors
                    [&::-moz-range-thumb]:w-4
                    [&::-moz-range-thumb]:h-4
                    [&::-moz-range-thumb]:rounded-full
                    [&::-moz-range-thumb]:border-0
                    ${deck === 'A'
                      ? '[&::-webkit-slider-thumb]:bg-blue-500 [&::-webkit-slider-thumb]:hover:bg-blue-400 [&::-moz-range-thumb]:bg-blue-500'
                      : '[&::-webkit-slider-thumb]:bg-orange-500 [&::-webkit-slider-thumb]:hover:bg-orange-400 [&::-moz-range-thumb]:bg-orange-500'
                    }`}
                  style={{
                    background: `linear-gradient(to right, ${deck === 'A' ? '#3b82f6' : '#f97316'} ${volume}%, #404040 ${volume}%)`
                  }}
                  title={`Volume: ${volume}%`}
                />
                <span className="text-xs text-neutral-500 w-8">{volume}%</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function getSegmentColor(label) {
  const colors = {
    intro: '#3b82f6',
    verse: '#8b5cf6',
    chorus: '#ec4899',
    drop: '#ef4444',
    bridge: '#f59e0b',
    outro: '#6366f1',
    inst: '#14b8a6',
    break: '#64748b',
    end: '#374151',
  }
  return colors[label] || '#4b5563'
}
