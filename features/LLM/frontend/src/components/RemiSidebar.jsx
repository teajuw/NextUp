import { useState } from 'react'

export default function RemiSidebar({ collapsed, onToggle }) {
  if (collapsed) {
    return (
      <div className="w-10 bg-neutral-900 border-l border-neutral-800 flex flex-col items-center py-4">
        <button
          onClick={onToggle}
          className="text-neutral-500 hover:text-white transition-colors text-lg"
          title="Expand REMI"
        >
          🐀
        </button>
      </div>
    )
  }

  return (
    <div className="w-72 bg-neutral-900 border-l border-neutral-800 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">🐀</span>
          <span className="text-white font-medium text-sm">REMI</span>
        </div>
        <button
          onClick={onToggle}
          className="text-neutral-500 hover:text-white transition-colors text-xs"
        >
          ▶
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 overflow-y-auto">
        <div className="space-y-4">
          {/* Status */}
          <div className="text-center py-8">
            <div className="text-4xl mb-3">🐀</div>
            <div className="text-neutral-400 text-sm">
              AI Assistant
            </div>
            <div className="text-neutral-600 text-xs mt-1">
              Coming soon
            </div>
          </div>

          {/* Placeholder features */}
          <div className="space-y-2 text-xs text-neutral-600">
            <div className="p-3 rounded-lg bg-neutral-800/50 border border-neutral-700/50">
              <div className="text-neutral-400 font-medium mb-1">Transition Suggestions</div>
              <div>AI-powered recommendations for blend points</div>
            </div>
            <div className="p-3 rounded-lg bg-neutral-800/50 border border-neutral-700/50">
              <div className="text-neutral-400 font-medium mb-1">Compatibility Analysis</div>
              <div>Detailed explanations of why tracks work together</div>
            </div>
            <div className="p-3 rounded-lg bg-neutral-800/50 border border-neutral-700/50">
              <div className="text-neutral-400 font-medium mb-1">Ask REMI</div>
              <div>Chat with your AI mixing assistant</div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-neutral-800">
        <div className="text-[10px] text-neutral-600 text-center">
          Powered by Claude
        </div>
      </div>
    </div>
  )
}
