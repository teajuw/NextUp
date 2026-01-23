import Waveform from './Waveform'

export default function TrackCard({ track, audioUrl }) {
  const { filename, duration, bpm, key, mode, camelot, structure, genres } = track

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-4">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-medium text-white truncate max-w-md">
            {filename}
          </h3>
          <div className="flex items-center gap-3 mt-1 text-sm text-neutral-400">
            <span>{formatDuration(duration)}</span>
            <span className="text-neutral-600">|</span>
            <span className="font-mono">{bpm.allin1} BPM</span>
            <span className="text-neutral-600">|</span>
            <span className="font-mono">
              {key} {mode} ({camelot})
            </span>
          </div>
        </div>

        {/* Genres */}
        {genres && genres.length > 0 && (
          <div className="flex gap-1 flex-wrap justify-end max-w-xs">
            {genres.slice(0, 3).map((genre, i) => (
              <span
                key={i}
                className="px-2 py-0.5 bg-neutral-800 text-neutral-300 text-xs rounded"
              >
                {genre.label.replace(' music', '')}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Waveform */}
      <Waveform audioUrl={audioUrl} segments={structure} />

      {/* Segment summary */}
      <div className="mt-4 pt-4 border-t border-neutral-800">
        <div className="flex flex-wrap gap-2">
          {getSegmentSummary(structure).map(({ label, count }) => (
            <span
              key={label}
              className="px-2 py-1 text-xs rounded"
              style={{ backgroundColor: getSegmentColor(label) + '40' }}
            >
              {label} x{count}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function getSegmentSummary(segments) {
  const counts = {}
  segments.forEach((s) => {
    counts[s.label] = (counts[s.label] || 0) + 1
  })
  return Object.entries(counts).map(([label, count]) => ({ label, count }))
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
