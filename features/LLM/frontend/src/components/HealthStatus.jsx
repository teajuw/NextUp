import { useState, useEffect } from 'react'

function StatusDot({ status }) {
  const colors = {
    ok: 'bg-green-500',
    error: 'bg-red-500',
    loading: 'bg-yellow-500 animate-pulse',
  }
  return <div className={`w-2 h-2 rounded-full ${colors[status] || 'bg-neutral-500'}`} />
}

export default function HealthStatus() {
  const [health, setHealth] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health')
        if (res.ok) {
          const data = await res.json()
          setHealth(data)
        }
      } catch (err) {
        setHealth({ status: 'error' })
      }
      setLoading(false)
    }

    checkHealth()
    // Check every 30 seconds
    const interval = setInterval(checkHealth, 30000)
    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-neutral-500 text-xs">
        <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
        <span>Checking...</span>
      </div>
    )
  }

  if (!health) {
    return (
      <div className="flex items-center gap-2 text-red-500 text-xs">
        <div className="w-2 h-2 rounded-full bg-red-500" />
        <span>Backend offline</span>
      </div>
    )
  }

  const overallColor = {
    healthy: 'text-green-500',
    degraded: 'text-yellow-500',
    unhealthy: 'text-red-500',
  }

  return (
    <div className="text-xs">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 hover:bg-neutral-800 rounded px-2 py-1 w-full text-left"
      >
        <StatusDot status={health.status === 'healthy' ? 'ok' : health.status === 'degraded' ? 'loading' : 'error'} />
        <span className={overallColor[health.status]}>
          {health.status === 'healthy' ? 'All systems go' : health.status}
        </span>
        <span className="text-neutral-600 ml-auto">{expanded ? '−' : '+'}</span>
      </button>

      {expanded && (
        <div className="mt-2 space-y-1 pl-4 border-l border-neutral-800 ml-1">
          <div className="flex items-center gap-2">
            <StatusDot status={health.cuda?.status} />
            <span className="text-neutral-400">CUDA</span>
            <span className="text-neutral-600 ml-auto truncate max-w-[100px]" title={health.cuda?.detail}>
              {health.cuda?.detail?.split(' ')[0] || '?'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <StatusDot status={health.structure_analyzer?.status} />
            <span className="text-neutral-400">Structure</span>
          </div>
          <div className="flex items-center gap-2">
            <StatusDot status={health.panns?.status} />
            <span className="text-neutral-400">Tags</span>
          </div>
          <div className="flex items-center gap-2">
            <StatusDot status={health.spotdl?.status} />
            <span className="text-neutral-400">Spotify</span>
          </div>
          <div className="text-neutral-600 pt-1">
            {health.library_track_count} tracks
          </div>
        </div>
      )}
    </div>
  )
}
