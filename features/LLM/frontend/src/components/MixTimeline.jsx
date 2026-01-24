import TrackLane from './TrackLane'

export default function MixTimeline({
  tracks,
  onRemoveTrack,
  onAddTrack,
  masterVolume = 100,
}) {
  // Determine deck for each track (alternating A/B)
  const getDeck = (index) => (index % 2 === 0 ? 'A' : 'B')

  if (tracks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-neutral-500">
        <svg className="w-16 h-16 mb-4 text-neutral-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
        </svg>
        <p className="text-lg mb-2">Start your mix</p>
        <p className="text-sm text-neutral-600 mb-6">
          Add tracks from the library to begin
        </p>
        <button
          onClick={() => onAddTrack?.()}
          className="flex items-center gap-2 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 rounded-lg transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add First Track
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {tracks.map((track, index) => (
        <div key={track.id || index}>
          {/* Transition zone indicator (between tracks) */}
          {index > 0 && (
            <div className="flex items-center gap-3 py-2 px-4 my-2">
              <div className="flex-1 border-t border-dashed border-neutral-700" />
              <span className="text-xs text-neutral-600 uppercase tracking-wider">
                Transition {index}
              </span>
              <div className="flex-1 border-t border-dashed border-neutral-700" />
            </div>
          )}

          <TrackLane
            track={track.analysis}
            artist={track.artist}
            title={track.title}
            deck={getDeck(index)}
            audioUrl={track.audioUrl}
            analyzing={track.analyzing}
            onRemove={() => onRemoveTrack?.(index)}
            masterVolume={masterVolume}
          />
        </div>
      ))}

      {/* Add track button */}
      <button
        onClick={() => onAddTrack?.()}
        className="w-full flex items-center justify-center gap-2 py-4 border-2 border-dashed border-neutral-700 hover:border-neutral-600 rounded-lg text-neutral-500 hover:text-neutral-400 transition-colors"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Add Track (Deck {getDeck(tracks.length)})
      </button>
    </div>
  )
}
