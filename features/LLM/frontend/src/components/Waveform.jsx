import { useEffect, useRef, useState } from 'react'
import WaveSurfer from 'wavesurfer.js'

export default function Waveform({ audioUrl, segments = [], onReady }) {
  const containerRef = useRef(null)
  const wavesurferRef = useRef(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    if (!containerRef.current || !audioUrl) return

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: '#4a4a4a',
      progressColor: '#22c55e',
      cursorColor: '#fff',
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      height: 80,
      normalize: true,
    })

    ws.load(audioUrl)

    ws.on('ready', () => {
      setDuration(ws.getDuration())
      onReady?.()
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
  }, [audioUrl, onReady])

  const togglePlay = () => {
    wavesurferRef.current?.playPause()
  }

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
    <div className="w-full">
      {/* Segment markers */}
      {segments.length > 0 && duration > 0 && (
        <div className="relative h-6 mb-1">
          {segments.map((segment, i) => (
            <div
              key={i}
              className="absolute h-full flex items-center justify-center text-xs uppercase tracking-wider"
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
      <div ref={containerRef} className="w-full" />

      {/* Controls */}
      <div className="flex items-center gap-4 mt-3">
        <button
          onClick={togglePlay}
          className="w-10 h-10 rounded-full bg-green-500 hover:bg-green-400 flex items-center justify-center transition-colors"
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

        <div className="text-sm text-neutral-400 font-mono">
          {formatTime(currentTime)} / {formatTime(duration)}
        </div>

        {currentSegment && (
          <div
            className="px-2 py-1 rounded text-xs uppercase tracking-wider"
            style={{ backgroundColor: getSegmentColor(currentSegment.label) }}
          >
            {currentSegment.label}
          </div>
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
