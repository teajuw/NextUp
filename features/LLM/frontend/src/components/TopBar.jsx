import { useState } from 'react'
import RemiLogo from '../assets/remi-logo-2.svg'
import SetTimeline from './SetTimeline'

export default function TopBar({
  activeTab,
  onTabChange,
  planTracks = [],
  currentTransition = 0,
  onSelectTransition,
  onRemoveTrack,
  onReorderTracks,
  onAddTrack,
  onTrackClick,
}) {
  const [healthModalOpen, setHealthModalOpen] = useState(false)
  const [healthStatus, setHealthStatus] = useState(null)
  const [activityLogs, setActivityLogs] = useState([])

  // Fetch health and activity on modal open
  const openHealthModal = async () => {
    try {
      const [healthRes, activityRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/activity')
      ])
      const healthData = await healthRes.json()
      const activityData = await activityRes.json()
      setHealthStatus(healthData)
      // Combine recent, downloads, and analyses
      const logs = [
        ...(activityData.recent || []),
        ...(activityData.downloads || []),
        ...(activityData.analyses || [])
      ].slice(0, 10) // Show last 10
      setActivityLogs(logs)
    } catch (err) {
      setHealthStatus({ status: 'error', error: err.message })
    }
    setHealthModalOpen(true)
  }

  // Health indicator color
  const getHealthColor = () => {
    if (!healthStatus) return 'bg-neutral-600'
    switch (healthStatus.status) {
      case 'healthy': return 'bg-emerald-500'
      case 'degraded': return 'bg-amber-500'
      default: return 'bg-red-500'
    }
  }

  return (
    <>
      <header className="h-14 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between px-6 relative">

        {/* Left: Branding */}
        <div className="flex items-center gap-3">
          <img src={RemiLogo} alt="" className="w-7 h-7" />
          <span className="font-bold text-white text-lg tracking-wider">REMI</span>
          <span className="text-neutral-600">·</span>
          <span className="text-xs text-neutral-500 italic tracking-wide">"anyone can cook"</span>
        </div>

        {/* Spacer for balance */}
        <div className="flex-1" />

        {/* Center: Set Timeline - absolutely centered */}
        {planTracks.length > 0 && (
          <div className="absolute left-1/2 -translate-x-1/2">
            <SetTimeline
              tracks={planTracks}
              currentTransition={currentTransition}
              onSelectTransition={onSelectTransition}
              onRemoveTrack={onRemoveTrack}
              onReorderTracks={onReorderTracks}
              onAddTrack={onAddTrack}
              onTrackClick={onTrackClick}
            />
          </div>
        )}

        {/* Right: Health + Mode selector */}
        <div className="flex items-center gap-3">
          {/* Health Status Button */}
          <div className="relative">
            <button
              onClick={openHealthModal}
              className="w-7 h-7 rounded-md bg-neutral-800/50 border border-neutral-700/50 flex items-center justify-center hover:bg-neutral-700/50 transition-colors"
              title="System Health"
            >
              <svg className={`w-3.5 h-3.5 ${getHealthColor().replace('bg-', 'text-')}`} fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
              </svg>
            </button>

            {/* Dropdown panel */}
            {healthModalOpen && (
              <div className="absolute top-full right-0 mt-2 bg-neutral-900 border border-neutral-700 rounded-lg shadow-xl p-4 min-w-[280px] max-h-[400px] overflow-y-auto z-50">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-white">System</span>
                  <button
                    onClick={() => setHealthModalOpen(false)}
                    className="text-neutral-500 hover:text-white transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Health Status */}
                {healthStatus ? (
                  <div className="space-y-1.5 text-xs mb-4">
                    {Object.entries(healthStatus).filter(([k]) => k !== 'status').map(([key, val]) => (
                      <div key={key} className="flex items-center justify-between gap-4">
                        <span className="text-neutral-400 capitalize">{key.replace(/_/g, ' ')}</span>
                        {typeof val === 'object' && val.status ? (
                          <span className={val.status === 'ok' ? 'text-emerald-400' : 'text-red-400'}>
                            {val.status === 'ok' ? '✓' : '✗'}
                          </span>
                        ) : (
                          <span className="text-neutral-300 truncate max-w-[140px]">{String(val)}</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-xs text-neutral-500 mb-4">Loading...</div>
                )}

                {/* Activity Logs */}
                {activityLogs.length > 0 && (
                  <>
                    <div className="border-t border-neutral-700 pt-3 mt-3">
                      <span className="text-xs font-medium text-neutral-500 uppercase tracking-wider">Recent Activity</span>
                    </div>
                    <div className="mt-2 space-y-2">
                      {activityLogs.map((log, i) => (
                        <div key={log.id || i} className="text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              log.status === 'completed' ? 'bg-emerald-400' :
                              log.status === 'error' ? 'bg-red-400' :
                              'bg-white animate-pulse'
                            }`} />
                            <span className="text-neutral-300 truncate flex-1">
                              {log.track_name || log.artist || 'Unknown'}
                            </span>
                            <span className="text-neutral-600 text-[10px]">{log.type}</span>
                          </div>
                          {log.stage && log.status !== 'completed' && (
                            <div className="text-neutral-500 text-[10px] ml-3.5 mt-0.5">{log.stage}</div>
                          )}
                          {log.error && (
                            <div className="text-red-400 text-[10px] ml-3.5 mt-0.5">{log.error}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Mode selector */}
          <div className="flex bg-neutral-800/50 rounded-lg p-0.5 border border-neutral-700/50">
            <button
              onClick={() => onTabChange('plan')}
              className={`
                px-4 py-1.5 text-xs font-medium tracking-wider transition-all rounded-md
                ${activeTab === 'plan'
                  ? 'bg-neutral-700 text-white shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-300'
                }
              `}
            >
              PREP
            </button>
            <button
              onClick={() => onTabChange('edit')}
              className={`
                px-4 py-1.5 text-xs font-medium tracking-wider transition-all rounded-md
                ${activeTab === 'edit'
                  ? 'bg-neutral-700 text-white shadow-sm'
                  : 'text-neutral-500 hover:text-neutral-300'
                }
              `}
            >
              COOK
            </button>
          </div>
        </div>
      </header>
    </>
  )
}
