import { useEffect, useState } from 'react'

export default function HealthModal({ isOpen, onClose, healthData }) {
  const [logs, setLogs] = useState([])

  // Fetch activity logs when modal opens
  useEffect(() => {
    if (isOpen) {
      fetch('/api/activity')
        .then(res => res.json())
        .then(data => {
          const allLogs = [...(data.downloads || []), ...(data.analyses || []), ...(data.recent || [])]
          setLogs(allLogs.slice(0, 20))
        })
        .catch(() => setLogs([]))
    }
  }, [isOpen])

  if (!isOpen) return null

  const getStatusIcon = (status) => {
    switch (status) {
      case 'ok': return '✓'
      case 'error': return '✗'
      default: return '○'
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'ok': return 'text-emerald-400'
      case 'error': return 'text-red-400'
      default: return 'text-neutral-400'
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-neutral-900 border border-neutral-700 rounded-lg w-full max-w-lg mx-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-800">
          <h2 className="text-white font-medium">System Health</h2>
          <button
            onClick={onClose}
            className="text-neutral-500 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Overall Status */}
          {healthData && (
            <div className={`text-sm font-medium ${
              healthData.status === 'healthy' ? 'text-emerald-400' :
              healthData.status === 'degraded' ? 'text-amber-400' : 'text-red-400'
            }`}>
              Status: {healthData.status?.toUpperCase()}
            </div>
          )}

          {/* Component Status */}
          {healthData && (
            <div className="space-y-2">
              <h3 className="text-xs text-neutral-500 uppercase tracking-wider">Components</h3>
              <div className="space-y-1 text-sm">
                {healthData.cuda && (
                  <div className="flex justify-between">
                    <span className="text-neutral-400">CUDA</span>
                    <span className={getStatusColor(healthData.cuda.status)}>
                      {getStatusIcon(healthData.cuda.status)} {healthData.cuda.detail}
                    </span>
                  </div>
                )}
                {healthData.structure_analyzer && (
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Structure Analyzer</span>
                    <span className={getStatusColor(healthData.structure_analyzer.status)}>
                      {getStatusIcon(healthData.structure_analyzer.status)} {healthData.structure_analyzer.detail}
                    </span>
                  </div>
                )}
                {healthData.panns && (
                  <div className="flex justify-between">
                    <span className="text-neutral-400">PANNs (Tags)</span>
                    <span className={getStatusColor(healthData.panns.status)}>
                      {getStatusIcon(healthData.panns.status)} {healthData.panns.detail}
                    </span>
                  </div>
                )}
                {healthData.spotdl && (
                  <div className="flex justify-between">
                    <span className="text-neutral-400">Spotify Import</span>
                    <span className={getStatusColor(healthData.spotdl.status)}>
                      {getStatusIcon(healthData.spotdl.status)} {healthData.spotdl.detail}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Library Stats */}
          {healthData && (
            <div className="space-y-2">
              <h3 className="text-xs text-neutral-500 uppercase tracking-wider">Library</h3>
              <div className="text-sm text-neutral-400">
                <div>{healthData.library_track_count} tracks</div>
                <div className="text-xs text-neutral-600 truncate">{healthData.library_path}</div>
              </div>
            </div>
          )}

          {/* Recent Activity */}
          <div className="space-y-2">
            <h3 className="text-xs text-neutral-500 uppercase tracking-wider">Recent Activity</h3>
            {logs.length === 0 ? (
              <div className="text-sm text-neutral-600">No recent activity</div>
            ) : (
              <div className="space-y-1 text-xs">
                {logs.map((log, i) => (
                  <div key={i} className="flex justify-between text-neutral-400">
                    <span className="truncate flex-1 mr-2">
                      {log.track_name} - {log.artist}
                    </span>
                    <span className={
                      log.status === 'completed' ? 'text-emerald-500' :
                      log.status === 'failed' ? 'text-red-500' :
                      'text-amber-500'
                    }>
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-neutral-800">
          <button
            onClick={onClose}
            className="w-full py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-sm rounded transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
