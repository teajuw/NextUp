import { useState, useEffect } from 'react'
import './App.css'

const API = 'http://localhost:8000'

function App() {
  const [tracks, setTracks] = useState([])
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('title')
  const [sortDir, setSortDir] = useState('asc')
  const [loading, setLoading] = useState(false)
  const [adding, setAdding] = useState(false)
  const [addStage, setAddStage] = useState('')
  const [compareId, setCompareId] = useState(null)

  useEffect(() => {
    fetchTracks()
  }, [])

  const fetchTracks = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API}/tracks`)
      const data = await res.json()
      setTracks(data)
    } catch (err) {
      console.error('Failed to fetch tracks:', err)
    }
    setLoading(false)
  }

  const isYouTubeUrl = (str) => {
    return str.includes('youtube.com/') || str.includes('youtu.be/')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isYouTubeUrl(search)) {
      setAdding(true)
      setAddStage('downloading')

      // Poll for status updates
      const pollStatus = setInterval(async () => {
        try {
          const statusRes = await fetch(`${API}/add/status`)
          const status = await statusRes.json()
          if (status.stage) setAddStage(status.stage)
          if (!status.running) clearInterval(pollStatus)
        } catch {}
      }, 500)

      try {
        const res = await fetch(`${API}/add`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: search })
        })
        clearInterval(pollStatus)
        if (res.ok) {
          setSearch('')
          await fetchTracks()
        } else {
          const err = await res.json()
          console.error('Failed to add track:', err.detail)
        }
      } catch (err) {
        clearInterval(pollStatus)
        console.error('Failed to add track:', err)
      }
      setAdding(false)
      setAddStage('')
    }
  }

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(column)
      setSortDir('asc')
    }
  }

  const filtered = tracks.filter(t => {
    if (isYouTubeUrl(search)) return true
    if (!search.trim()) return true

    try {
      // Try regex search first
      const regex = new RegExp(search, 'i')
      return (
        regex.test(t.title || '') ||
        regex.test(t.artist || '') ||
        regex.test(t.camelot || '')
      )
    } catch {
      // Fall back to simple search if invalid regex
      const q = search.toLowerCase()
      return (
        t.title?.toLowerCase().includes(q) ||
        t.artist?.toLowerCase().includes(q) ||
        t.camelot?.toLowerCase().includes(q)
      )
    }
  })

  const sorted = [...filtered].sort((a, b) => {
    let aVal = a[sortBy] ?? ''
    let bVal = b[sortBy] ?? ''
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal
    }
    return sortDir === 'asc'
      ? String(aVal).localeCompare(String(bVal))
      : String(bVal).localeCompare(String(aVal))
  })

  const getCompatible = (track) => {
    return tracks.filter(t => {
      if (t.id === track.id) return false
      const bpmDiff = Math.abs((t.bpm || 0) - (track.bpm || 0))
      return bpmDiff <= 5
    }).slice(0, 5)
  }

  const SortIcon = ({ column }) => {
    if (sortBy !== column) return <span className="sort-icon">⇅</span>
    return <span className="sort-icon">{sortDir === 'asc' ? '↑' : '↓'}</span>
  }

  const EnergyBar = ({ value }) => {
    const pct = Math.round((value || 0) * 100)
    return (
      <div className="energy-bar">
        <div className="energy-fill" style={{ width: `${pct}%` }} />
      </div>
    )
  }

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const SEGMENT_COLORS = {
    intro: '#22c55e',
    verse: '#3b82f6',
    chorus: '#eab308',
    bridge: '#a855f7',
    outro: '#ef4444',
    inst: '#06b6d4',
    solo: '#f97316',
  }

  const StructureTimeline = ({ structure, duration }) => {
    if (!structure) return <span className="no-structure">No structure data</span>

    let segments = []
    try {
      segments = JSON.parse(structure)
    } catch {
      return <span className="no-structure">Invalid structure data</span>
    }

    return (
      <div className="structure-timeline">
        <div className="timeline-bar">
          {segments.map((seg, i) => {
            const width = ((seg.end - seg.start) / duration) * 100
            const left = (seg.start / duration) * 100
            return (
              <div
                key={i}
                className="timeline-segment"
                style={{
                  left: `${left}%`,
                  width: `${width}%`,
                  backgroundColor: SEGMENT_COLORS[seg.label] || '#666',
                }}
                title={`${seg.label}: ${formatTime(seg.start)} - ${formatTime(seg.end)}`}
              />
            )
          })}
        </div>
        <div className="timeline-labels">
          {segments.map((seg, i) => (
            <span key={i} className="segment-label" style={{ color: SEGMENT_COLORS[seg.label] || '#666' }}>
              {seg.label} ({formatTime(seg.start)})
            </span>
          ))}
        </div>
      </div>
    )
  }

  // Mini waveform for table rows - downsampled to ~100 bars
  const MiniWaveform = ({ peaks, structure, duration }) => {
    if (!peaks) return <div className="mini-waveform-empty" />

    let peaksArray = []
    let segments = []

    try {
      peaksArray = JSON.parse(peaks)
    } catch {
      return <div className="mini-waveform-empty" />
    }

    try {
      if (structure) segments = JSON.parse(structure)
    } catch {
      segments = []
    }

    // Downsample to ~100 bars for mini view
    const step = Math.ceil(peaksArray.length / 100)
    const downsampled = []
    for (let i = 0; i < peaksArray.length; i += step) {
      const chunk = peaksArray.slice(i, i + step)
      downsampled.push(Math.max(...chunk))
    }

    const getColorForTime = (timeRatio) => {
      const time = timeRatio * duration
      for (const seg of segments) {
        if (time >= seg.start && time < seg.end) {
          return SEGMENT_COLORS[seg.label] || '#666'
        }
      }
      return '#444'
    }

    return (
      <div className="mini-waveform">
        {downsampled.map((peak, i) => {
          const timeRatio = i / downsampled.length
          const color = getColorForTime(timeRatio)
          const height = Math.max(2, peak * 100)
          return (
            <div
              key={i}
              className="mini-waveform-bar"
              style={{
                height: `${height}%`,
                backgroundColor: color,
              }}
            />
          )
        })}
      </div>
    )
  }

  const WaveformWithStructure = ({ peaks, structure, duration }) => {
    const [hoverSegment, setHoverSegment] = useState(null)
    const [hoverTime, setHoverTime] = useState(null)

    if (!peaks) return <div className="no-waveform">No waveform data</div>

    let peaksArray = []
    let segments = []

    try {
      peaksArray = JSON.parse(peaks)
    } catch {
      return <div className="no-waveform">Invalid waveform data</div>
    }

    try {
      if (structure) segments = JSON.parse(structure)
    } catch {
      segments = []
    }

    // Get segment for a given time
    const getSegmentForTime = (time) => {
      for (const seg of segments) {
        if (time >= seg.start && time < seg.end) {
          return seg
        }
      }
      return null
    }

    // Get color for each peak based on which segment it falls into
    const getColorForTime = (timeRatio) => {
      const seg = getSegmentForTime(timeRatio * duration)
      return seg ? (SEGMENT_COLORS[seg.label] || '#666') : '#555'
    }

    // Handle mouse move over waveform
    const handleMouseMove = (e) => {
      const rect = e.currentTarget.getBoundingClientRect()
      const x = e.clientX - rect.left
      const ratio = x / rect.width
      const time = ratio * duration
      const seg = getSegmentForTime(time)
      setHoverSegment(seg)
      setHoverTime(time)
    }

    const handleMouseLeave = () => {
      setHoverSegment(null)
      setHoverTime(null)
    }

    return (
      <div className="waveform-container">
        {/* Hover tooltip */}
        {hoverSegment && (
          <div className="waveform-tooltip">
            <span
              className="tooltip-label"
              style={{ color: SEGMENT_COLORS[hoverSegment.label] }}
            >
              {hoverSegment.label}
            </span>
            <span className="tooltip-time">{formatTime(hoverTime)}</span>
          </div>
        )}

        <div
          className="waveform"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        >
          {peaksArray.map((peak, i) => {
            const timeRatio = i / peaksArray.length
            const color = getColorForTime(timeRatio)
            const height = Math.max(2, peak * 100)
            return (
              <div
                key={i}
                className="waveform-bar"
                style={{
                  height: `${height}%`,
                  backgroundColor: color,
                }}
              />
            )
          })}
        </div>

        {/* Section boundary timestamps */}
        <div className="waveform-timestamps">
          {segments.map((seg, i) => (
            <span
              key={i}
              className="timestamp-marker"
              style={{
                left: `${(seg.start / duration) * 100}%`,
                color: SEGMENT_COLORS[seg.label],
              }}
            >
              {formatTime(seg.start)}
            </span>
          ))}
          <span
            className="timestamp-marker"
            style={{ left: '100%' }}
          >
            {formatTime(duration)}
          </span>
        </div>

        {/* Legend */}
        {segments.length > 0 && (
          <div className="waveform-legend">
            {[...new Set(segments.map(s => s.label))].map(label => (
              <span key={label} className="legend-item">
                <span className="legend-dot" style={{ backgroundColor: SEGMENT_COLORS[label] }} />
                {label}
              </span>
            ))}
          </div>
        )}
      </div>
    )
  }

  const selectedTrack = compareId ? tracks.find(t => t.id === compareId) : null

  return (
    <div className="app">
      <header>
        <h1>Next-Up</h1>
        <p className="subtitle">DJ Track Analysis</p>
      </header>

      <form onSubmit={handleSubmit} className="search-bar">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search (regex) or paste YouTube URL..."
        />
        <button type="submit" disabled={adding}>
          {adding ? (addStage || 'Adding...') : isYouTubeUrl(search) ? 'Add' : 'Search'}
        </button>
      </form>

      {/* Compare panel at top when a track is selected */}
      {selectedTrack && (
        <div className="compare-panel">
          <div className="compare-header">
            <h3>{selectedTrack.artist} - {selectedTrack.title}</h3>
            <button className="close-btn" onClick={() => setCompareId(null)}>✕</button>
          </div>
          <div className="track-stats">
            <span>{selectedTrack.bpm?.toFixed(1)} BPM</span>
            <span className="camelot-badge">{selectedTrack.camelot}</span>
            <span>{formatTime(selectedTrack.duration || 0)}</span>
          </div>
          <WaveformWithStructure
            peaks={selectedTrack.peaks}
            structure={selectedTrack.structure}
            duration={selectedTrack.duration}
          />
          <div className="compatible-section">
            <h4>Compatible Tracks (±5 BPM)</h4>
            <ul className="compat-list">
              {getCompatible(selectedTrack).map(t => (
                <li key={t.id} onClick={() => setCompareId(t.id)}>
                  <span className="compat-title">{t.artist} - {t.title}</span>
                  <span className="compat-meta">{t.bpm?.toFixed(1)} BPM · {t.camelot}</span>
                </li>
              ))}
              {getCompatible(selectedTrack).length === 0 && (
                <li className="no-compat">No compatible tracks found</li>
              )}
            </ul>
          </div>
        </div>
      )}

      {/* Track list with mini waveforms */}
      <div className="track-list-section">
        <div className="section-header">
          <h2>Library</h2>
          <span className="track-count">{tracks.length} tracks</span>
        </div>

        {loading ? (
          <div className="loading">Loading tracks...</div>
        ) : (
          <div className="track-list">
            {sorted.map(track => (
              <div
                key={track.id}
                className={`track-row ${compareId === track.id ? 'selected' : ''}`}
                onClick={() => setCompareId(compareId === track.id ? null : track.id)}
              >
                <div className="track-info">
                  <div className="track-title">{track.title}</div>
                  <div className="track-artist">{track.artist}</div>
                </div>
                <div className="track-waveform">
                  <MiniWaveform
                    peaks={track.peaks}
                    structure={track.structure}
                    duration={track.duration}
                  />
                </div>
                <div className="track-meta">
                  <span className="bpm">{track.bpm?.toFixed(0)}</span>
                  <span className="camelot-badge">{track.camelot}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
