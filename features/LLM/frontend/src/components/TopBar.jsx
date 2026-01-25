import { useState } from 'react'
import HealthModal from './HealthModal'
import RemiLogo from '../assets/remi-logo-2.svg'

export default function TopBar({ activeTab, onTabChange }) {
  const [healthModalOpen, setHealthModalOpen] = useState(false)
  const [healthStatus, setHealthStatus] = useState(null)

  // Fetch health on modal open
  const openHealthModal = async () => {
    try {
      const res = await fetch('/api/health')
      const data = await res.json()
      setHealthStatus(data)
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
      <header className="h-14 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between px-6">

        {/* Left: Branding */}
        <div className="flex items-center gap-3">
          <img src={RemiLogo} alt="" className="w-7 h-7" />
          <span className="font-bold text-white text-lg tracking-wider">REMI</span>
          <span className="text-neutral-600">·</span>
          <span className="text-xs text-neutral-500 italic tracking-wide">"anyone can cook"</span>
        </div>

        {/* Center: Tab selector - split button */}
        <div className="flex">
          <button
            onClick={() => onTabChange('plan')}
            className={`
              px-5 py-1.5 text-xs font-medium tracking-wider transition-colors
              rounded-l-full border border-r-0
              ${activeTab === 'plan'
                ? 'bg-neutral-700 text-white border-neutral-600'
                : 'bg-neutral-800/50 text-neutral-500 border-neutral-700 hover:text-neutral-300'
              }
            `}
          >
            PLAN
          </button>
          <button
            onClick={() => onTabChange('edit')}
            className={`
              px-5 py-1.5 text-xs font-medium tracking-wider transition-colors
              rounded-r-full border
              ${activeTab === 'edit'
                ? 'bg-neutral-700 text-white border-neutral-600'
                : 'bg-neutral-800/50 text-neutral-500 border-neutral-700 hover:text-neutral-300'
              }
            `}
          >
            EDIT
          </button>
        </div>

        {/* Right: Health indicator */}
        <button
          onClick={openHealthModal}
          className="flex items-center gap-2 text-neutral-500 hover:text-neutral-300 transition-colors"
        >
          <div className={`w-2 h-2 rounded-full ${getHealthColor()}`} />
          <span className="text-xs">System</span>
        </button>
      </header>

      {/* Health Modal */}
      <HealthModal
        isOpen={healthModalOpen}
        onClose={() => setHealthModalOpen(false)}
        healthData={healthStatus}
      />
    </>
  )
}
