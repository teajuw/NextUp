import { useState, useEffect } from 'react'

export default function ActivitySidebar({ collapsed, onToggle }) {
  const [activity, setActivity] = useState({ downloads: [], analyses: [], recent: [] })
  const [health, setHealth] = useState(null)
  const [expandedJob, setExpandedJob] = useState(null) // For showing error details

  // Poll activity and health
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [actRes, healthRes] = await Promise.all([
          fetch('/api/activity'),
          fetch('/api/health')
        ])
        if (actRes.ok) setActivity(await actRes.json())
        if (healthRes.ok) setHealth(await healthRes.json())
      } catch (err) {
        console.error('Activity fetch error:', err)
      }
    }

    fetchData()
    const interval = setInterval(fetchData, 2000) // Poll every 2s
    return () => clearInterval(interval)
  }, [])

  const activeCount = activity.downloads.length + activity.analyses.length
  const hasErrors = activity.recent.some(j => j.status === 'failed')
  const errorCount = activity.recent.filter(j => j.status === 'failed').length

  // Health status color
  const healthColor = {
    healthy: 'bg-green-500',
    degraded: 'bg-yellow-500',
    unhealthy: 'bg-red-500',
  }[health?.status] || 'bg-neutral-600'

  // Collapsed view
  if (collapsed) {
    return (
      <aside className="w-12 border-l border-neutral-800 flex flex-col items-center py-3 bg-neutral-900">
        <button
          onClick={onToggle}
          className="relative p-2 hover:bg-neutral-800 rounded transition-colors text-neutral-400 hover:text-white"
          title={hasErrors ? `${errorCount} failed - click to view` : 'Show activity'}
        >
          {/* Health dot */}
          <div className={`w-3 h-3 rounded-full ${healthColor} ${activeCount > 0 ? 'animate-pulse' : ''}`} />

          {/* Activity badge (blue) */}
          {activeCount > 0 && (
            <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold bg-blue-500">
              {activeCount}
            </div>
          )}
        </button>

        {/* Error indicator (separate, below health) */}
        {hasErrors && (
          <button
            onClick={onToggle}
            className="mt-2 p-1.5 hover:bg-neutral-800 rounded transition-colors"
            title={`${errorCount} failed - click to view`}
          >
            <div className="flex items-center gap-1">
              <svg className="w-3.5 h-3.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="text-[10px] text-red-400 font-medium">{errorCount}</span>
            </div>
          </button>
        )}
      </aside>
    )
  }

  return (
    <aside className="w-72 border-l border-neutral-800 flex flex-col bg-neutral-900">
      {/* Header */}
      <div className="p-3 border-b border-neutral-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${healthColor}`} />
          <span className="text-sm font-semibold text-white">Activity</span>
        </div>
        <button
          onClick={onToggle}
          className="p-1.5 hover:bg-neutral-800 rounded transition-colors text-neutral-400 hover:text-white"
          title="Hide"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* System Health */}
        <div className="p-3 border-b border-neutral-800">
          <div className="text-xs text-neutral-500 uppercase tracking-wider mb-2">System</div>
          <div className="space-y-1.5">
            <HealthItem label="GPU (CUDA)" status={health?.cuda} />
            <HealthItem label="Structure" status={health?.structure_analyzer} />
            <HealthItem label="PANNs" status={health?.panns} />
            <HealthItem label="Spotify" status={health?.spotdl} />
          </div>
        </div>

        {/* Active Downloads */}
        {activity.downloads.length > 0 && (
          <div className="p-3 border-b border-neutral-800">
            <div className="text-xs text-neutral-500 uppercase tracking-wider mb-2">
              Downloading ({activity.downloads.length})
            </div>
            <div className="space-y-2">
              {activity.downloads.map(job => (
                <JobItem key={job.id} job={job} color="blue" />
              ))}
            </div>
          </div>
        )}

        {/* Active Analyses */}
        {activity.analyses.length > 0 && (
          <div className="p-3 border-b border-neutral-800">
            <div className="text-xs text-neutral-500 uppercase tracking-wider mb-2">
              Analyzing ({activity.analyses.length})
            </div>
            <div className="space-y-2">
              {activity.analyses.map(job => (
                <JobItem key={job.id} job={job} color="purple" />
              ))}
            </div>
          </div>
        )}

        {/* Idle state */}
        {activity.downloads.length === 0 && activity.analyses.length === 0 && (
          <div className="p-4 text-center text-neutral-600 text-sm">
            <svg className="w-8 h-8 mx-auto mb-2 text-neutral-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            All systems ready
          </div>
        )}

        {/* Recent Activity */}
        {activity.recent.length > 0 && (
          <div className="p-3">
            <div className="text-xs text-neutral-500 uppercase tracking-wider mb-2">Recent</div>
            <div className="space-y-1">
              {activity.recent.map(job => (
                <div key={job.id}>
                  <button
                    onClick={() => job.error && setExpandedJob(expandedJob === job.id ? null : job.id)}
                    className={`w-full flex items-center gap-2 text-xs p-1.5 rounded transition-colors ${
                      job.error ? 'hover:bg-neutral-800 cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    {job.status === 'completed' ? (
                      <svg className="w-3.5 h-3.5 text-green-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <svg className="w-3.5 h-3.5 text-red-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                    <span className={`truncate flex-1 text-left ${job.error ? 'text-red-400' : 'text-neutral-400'}`}>
                      {job.track_name}
                    </span>
                    <span className={`flex items-center gap-1 ${job.type === 'download' ? 'text-yellow-500' : 'text-blue-500'}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      <span className="text-[10px]">{job.type === 'download' ? 'Downloaded' : 'Analyzed'}</span>
                    </span>
                    {job.error && (
                      <svg className={`w-3 h-3 text-neutral-600 transition-transform ${expandedJob === job.id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    )}
                  </button>
                  {/* Error details (expanded) */}
                  {expandedJob === job.id && job.error && (
                    <div className="ml-6 mt-1 p-2 bg-red-500/10 border border-red-500/20 rounded text-xs text-red-400">
                      <div className="font-medium mb-1">Error:</div>
                      <div className="text-red-300">{job.error}</div>
                      <div className="text-neutral-500 mt-1 text-[10px]">
                        {job.artist} • {job.type === 'download' ? 'Download' : 'Analysis'}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}

function HealthItem({ label, status }) {
  const isOk = status?.status === 'ok'
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-neutral-400">{label}</span>
      <span className={isOk ? 'text-green-500' : 'text-red-400'}>
        {isOk ? '●' : '○'}
      </span>
    </div>
  )
}

function JobItem({ job, color }) {
  const colors = {
    blue: 'bg-blue-500',
    purple: 'bg-purple-500',
  }

  return (
    <div className="bg-neutral-800/50 rounded-lg p-2">
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm text-white truncate flex-1" title={job.track_name}>
          {job.track_name}
        </span>
        <span className="text-xs text-neutral-500 ml-2">{Math.round(job.progress)}%</span>
      </div>
      <div className="text-xs text-neutral-500 truncate mb-1.5">{job.artist}</div>

      {/* Progress bar */}
      <div className="h-1 bg-neutral-700 rounded-full overflow-hidden">
        <div
          className={`h-full ${colors[color]} transition-all duration-300`}
          style={{ width: `${job.progress}%` }}
        />
      </div>

      {/* Stage */}
      {job.stage && (
        <div className="text-[10px] text-neutral-600 mt-1 truncate">{job.stage}</div>
      )}
    </div>
  )
}
