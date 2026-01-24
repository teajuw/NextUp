export default function RightSidebar({
  collapsed,
  onToggle,
  tracks,
  onTrackClick,
  onRemoveTrack
}) {
  if (collapsed) {
    return (
      <aside className="w-12 border-l border-neutral-800 flex flex-col items-center py-4">
        <button
          onClick={onToggle}
          className="p-2 hover:bg-neutral-800 rounded transition-colors text-neutral-400 hover:text-white"
          title="Show queue"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
          </svg>
        </button>

        {tracks.length > 0 && (
          <div className="mt-4 w-6 h-6 bg-green-600 rounded-full flex items-center justify-center text-xs font-bold">
            {tracks.length}
          </div>
        )}
      </aside>
    )
  }

  return (
    <aside className="w-64 border-l border-neutral-800 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white uppercase tracking-wider">
          Queue
        </h2>
        <button
          onClick={onToggle}
          className="p-1 hover:bg-neutral-800 rounded transition-colors text-neutral-400 hover:text-white"
          title="Hide queue"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Track list */}
      <div className="flex-1 overflow-y-auto p-4">
        {tracks.length === 0 ? (
          <div className="text-neutral-500 text-sm text-center py-8">
            <svg className="w-12 h-12 mx-auto mb-3 text-neutral-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
            </svg>
            <p>No tracks in timeline</p>
            <p className="text-xs mt-1">Add tracks from the library</p>
          </div>
        ) : (
          <div className="space-y-2">
            {tracks.map((track, index) => (
              <div
                key={track.id || index}
                className="group flex items-center gap-3 p-2 rounded hover:bg-neutral-800 transition-colors cursor-pointer"
                onClick={() => onTrackClick?.(index)}
              >
                {/* Deck indicator */}
                <div className={`w-6 h-6 rounded flex items-center justify-center text-xs font-bold ${
                  index % 2 === 0
                    ? 'bg-blue-600/20 text-blue-400'
                    : 'bg-orange-600/20 text-orange-400'
                }`}>
                  {index % 2 === 0 ? 'A' : 'B'}
                </div>

                {/* Track info */}
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-neutral-200 truncate">
                    {track.title || track.name}
                  </div>
                  <div className="text-xs text-neutral-500 truncate">
                    {track.artist}
                  </div>
                </div>

                {/* Remove button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemoveTrack?.(index)
                  }}
                  className="p-1 opacity-0 group-hover:opacity-100 hover:bg-neutral-700 rounded transition-all text-neutral-500 hover:text-red-400"
                  title="Remove from timeline"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer with track count */}
      {tracks.length > 0 && (
        <div className="p-4 border-t border-neutral-800 text-xs text-neutral-500">
          {tracks.length} track{tracks.length !== 1 ? 's' : ''} in timeline
        </div>
      )}
    </aside>
  )
}
