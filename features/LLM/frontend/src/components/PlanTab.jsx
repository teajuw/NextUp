import { useState, useEffect } from 'react'
import TrackCard from './TrackCard'
import { getWeightedScore } from '../utils/compatibility'

export default function PlanTab({
  trackA,
  trackB,
  analysisA,
  analysisB,
  onSwap,
  onEditTransition,
  onRemoveA,
  onRemoveB,
  onAddTrack,
  onTrackClick,
  // Navigation props
  currentTransition = 0,
  totalTracks = 0,
  onPrevTransition,
  onNextTransition,
}) {
  const [comparison, setComparison] = useState(null)
  const [isDragOver, setIsDragOver] = useState(false)

  // Handle drag events for drop zone
  const handleDragOver = (e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setIsDragOver(true)
  }

  const handleDragLeave = (e) => {
    // Only trigger if leaving the container entirely
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragOver(false)
    }
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    try {
      const trackData = JSON.parse(e.dataTransfer.getData('application/json'))
      if (trackData && onAddTrack) {
        onAddTrack(trackData)
      }
    } catch (err) {
      console.error('Failed to parse dropped track:', err)
    }
  }

  const hasPrev = currentTransition > 0
  const hasNext = currentTransition < totalTracks - 2
  const totalTransitions = Math.max(0, totalTracks - 1)

  // Calculate comparison when both tracks have analysis
  useEffect(() => {
    if (analysisA && analysisB) {
      setComparison(calculateComparison(analysisA, analysisB))
    } else {
      setComparison(null)
    }
  }, [analysisA, analysisB])

  // Get overall compatibility rating - uses shared utility for consistent weighting
  const getOverallRating = () => {
    if (!analysisA || !analysisB) return null

    // Use shared utility for weighted score calculation
    const avgScore = getWeightedScore(analysisA, analysisB)

    // 1.5+ = Great, 0.8-1.5 = Decent, <0.8 = Challenging
    if (avgScore >= 1.5) return { label: 'Great Match', color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/30', dotColor: 'bg-emerald-400' }
    if (avgScore >= 0.8) return { label: 'Decent', color: 'text-neutral-800', bg: 'bg-white/80', border: 'border-white/50', dotColor: 'bg-neutral-300' }
    return { label: 'Challenging', color: 'text-red-400', bg: 'bg-red-500/20', border: 'border-red-500/30', dotColor: 'bg-red-400' }
  }

  const overall = getOverallRating()

  return (
    <div
      className={`h-full flex flex-col gap-3 relative transition-all duration-200 ${
        isDragOver ? 'ring-2 ring-emerald-500/50 ring-inset bg-emerald-500/5' : ''
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drop indicator overlay - covers everything */}
      {isDragOver && (
        <div className="absolute inset-0 z-[100] flex items-center justify-center pointer-events-none bg-neutral-950/70 backdrop-blur-[2px]">
          <div className="px-6 py-3 bg-emerald-500/30 border-2 border-emerald-400/60 rounded-xl shadow-2xl shadow-emerald-500/20">
            <span className="text-emerald-300 text-base font-medium">Drop to add to set</span>
          </div>
        </div>
      )}

      {/* Previous transition - glow effect */}
      {hasPrev && (
        <div
          className="absolute -top-4 -left-4 -right-4 h-4 z-30 cursor-pointer group"
          onClick={onPrevTransition}
        >
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/40 blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
        </div>
      )}

      {/* Track A */}
      <TrackCard
        track={trackA}
        analysis={analysisA}
        isTrackB={false}
        onRemove={onRemoveA}
        onTrackClick={onTrackClick}
      />

      {/* Comparison Bar with controls - always visible when at least one track */}
      {(trackA || trackB) && (
        <div className="flex items-center gap-2 py-2">
          {/* Swap button - left island */}
          <button
            onClick={onSwap}
            disabled={!trackA || !trackB}
            className={`p-2 rounded-lg transition-colors ${
              trackA && trackB
                ? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white'
                : 'bg-neutral-800/50 text-neutral-600 cursor-not-allowed'
            }`}
            title="Swap tracks"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
            </svg>
          </button>

          {/* Center: Comparison badges + overall rating */}
          <div className="flex-1 flex items-center justify-center gap-3 px-4 py-2 bg-neutral-800/50 rounded-lg border border-neutral-700/50">
            <ComparisonBadge label="BPM" comp={comparison?.bpm} />
            <div className="w-px h-4 bg-neutral-700" />
            <ComparisonBadge label="Key" comp={comparison?.key} />
            <div className="w-px h-4 bg-neutral-700" />
            <ComparisonBadge label="Energy" comp={comparison?.energy} />
            <div className="w-px h-4 bg-neutral-700" />
            <ComparisonBadge label="Genre" comp={comparison?.genre} />

            {/* Overall rating */}
            <div className="w-px h-4 bg-neutral-600" />
            {overall ? (
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${overall.color} ${overall.bg} border ${overall.border}`}>
                {overall.label}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded text-xs font-medium text-neutral-500 bg-neutral-800/50 border border-neutral-700/50">
                --
              </span>
            )}

          </div>

          {/* Edit transition button - right island */}
          <button
            onClick={onEditTransition}
            disabled={!trackA || !trackB}
            className={`p-2 rounded-lg transition-colors ${
              trackA && trackB
                ? 'bg-neutral-700 hover:bg-neutral-600 text-white'
                : 'bg-neutral-800/50 text-neutral-600 cursor-not-allowed'
            }`}
            title="Edit transition"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </button>
        </div>
      )}

      {/* Track B */}
      <TrackCard
        track={trackB}
        analysis={analysisB}
        isTrackB={true}
        onRemove={onRemoveB}
        onTrackClick={onTrackClick}
      />

      {/* Next transition - glow effect */}
      {hasNext && (
        <div
          className="absolute -bottom-4 -left-4 -right-4 h-4 z-30 cursor-pointer group"
          onClick={onNextTransition}
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-white/40 blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
        </div>
      )}
    </div>
  )
}

// Comparison badge component with tooltip
function ComparisonBadge({ label, comp }) {
  const [showTooltip, setShowTooltip] = useState(false)

  const colors = {
    good: 'text-emerald-400',
    neutral: 'text-neutral-300',
    bad: 'text-red-400'
  }

  if (!comp) {
    return (
      <div className="flex items-center gap-1.5 text-xs">
        <span className="text-neutral-500">{label}</span>
        <span className="text-neutral-600">--</span>
      </div>
    )
  }

  const { display, valueA, valueB, rating, tooltip } = comp

  return (
    <div
      className="relative flex items-center gap-1.5 text-xs cursor-help"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <span className="text-neutral-500">{label}</span>
      <span className={colors[rating] || 'text-neutral-400'}>
        {valueA && valueB ? (
          <span className="font-mono">
            {valueA} <span className="text-neutral-600">→</span> {valueB}
            {display && <span className="ml-1 opacity-75">({display})</span>}
          </span>
        ) : (
          display
        )}
      </span>

      {/* Tooltip */}
      {showTooltip && tooltip && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-neutral-900 border border-neutral-700 rounded-lg shadow-xl z-50 w-56 text-xs">
          <div className="text-neutral-300 leading-relaxed">{tooltip}</div>
          {/* Arrow */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-px">
            <div className="border-4 border-transparent border-t-neutral-700" />
          </div>
        </div>
      )}
    </div>
  )
}

// Calculate comparison between two analyses
function calculateComparison(analysisA, analysisB) {
  const comparison = {}

  // ===== BPM =====
  const getBpm = (analysis) => {
    if (typeof analysis.bpm === 'object') {
      return analysis.bpm.allin1 || analysis.bpm.essentia
    }
    return analysis.bpm
  }

  const bpmA = Math.round(getBpm(analysisA))
  const bpmB = Math.round(getBpm(analysisB))
  const bpmDiff = ((bpmB - bpmA) / bpmA) * 100
  const bpmAbsDiff = Math.abs(bpmDiff)

  let bpmRating, bpmTooltip
  if (bpmAbsDiff <= 3) {
    bpmRating = 'good'
    bpmTooltip = 'Tempos are nearly identical. Beatmatching will be seamless with minimal pitch adjustment.'
  } else if (bpmAbsDiff <= 6) {
    bpmRating = 'good'
    bpmTooltip = 'Small tempo difference. Easy to beatmatch, pitch shift will be barely noticeable.'
  } else if (bpmAbsDiff <= 10) {
    bpmRating = 'neutral'
    bpmTooltip = 'Moderate tempo difference. Beatmatching is doable but pitch shift may be audible. Consider a longer blend.'
  } else {
    bpmRating = 'bad'
    bpmTooltip = 'Large tempo gap. Significant time-stretching needed which may cause audio artifacts. Consider a hard cut or creative transition.'
  }

  comparison.bpm = {
    valueA: bpmA,
    valueB: bpmB,
    display: `${bpmDiff > 0 ? '+' : ''}${bpmDiff.toFixed(1)}%`,
    rating: bpmRating,
    tooltip: bpmTooltip
  }

  // ===== KEY (Camelot) =====
  const camelotA = analysisA.camelot
  const camelotB = analysisB.camelot
  const keyResult = calculateCamelotDiff(camelotA, camelotB)

  comparison.key = {
    valueA: camelotA || '?',
    valueB: camelotB || '?',
    display: keyResult.display,
    rating: keyResult.rating,
    tooltip: keyResult.tooltip
  }

  // ===== GENRE =====
  const getGenreLabel = (analysis) => {
    const genre = analysis.genres?.[0]
    if (!genre) return null
    const label = typeof genre === 'string' ? genre : genre.label
    return label?.replace(' music', '') // Clean up "electronic music" -> "electronic"
  }

  const genreA = getGenreLabel(analysisA) || '?'
  const genreB = getGenreLabel(analysisB) || '?'
  const sameGenre = genreA === genreB

  let genreRating, genreTooltip
  if (sameGenre) {
    genreRating = 'good'
    genreTooltip = 'Same genre - the tracks should blend naturally with similar sonic characteristics.'
  } else {
    // Could add genre adjacency logic here (house <-> techno = neutral, etc.)
    genreRating = 'neutral'
    genreTooltip = `Different genres. This can work with the right transition - focus on finding compatible moments where the energy and rhythm align.`
  }

  comparison.genre = {
    valueA: genreA,
    valueB: genreB,
    display: sameGenre ? 'match' : 'diff',
    rating: genreRating,
    tooltip: genreTooltip
  }

  // ===== ENERGY =====
  const getEnergy = (analysis) => {
    // Energy is stored in structure[].energy
    if (analysis.structure && analysis.structure.length > 0) {
      let totalEnergy = 0
      let count = 0
      for (const seg of analysis.structure) {
        if (seg.energy) {
          for (const stem of ['vocals', 'drums', 'bass', 'other']) {
            if (seg.energy[stem] !== undefined) {
              totalEnergy += seg.energy[stem]
              count++
            }
          }
        }
      }
      return count > 0 ? totalEnergy / count : null
    }
    return null
  }

  const energyA = getEnergy(analysisA)
  const energyB = getEnergy(analysisB)

  let energyDisplay, energyRating, energyTooltip
  if (energyA !== null && energyB !== null) {
    const energyDiff = ((energyB - energyA) / energyA) * 100
    const energyAbsDiff = Math.abs(energyDiff)

    if (energyAbsDiff <= 20) {
      energyDisplay = 'similar'
      energyRating = 'good'
      energyTooltip = 'Similar energy levels. The transition should feel smooth and natural.'
    } else if (energyAbsDiff <= 50) {
      energyDisplay = energyDiff > 0 ? 'builds' : 'drops'
      energyRating = 'neutral'
      energyTooltip = energyDiff > 0
        ? 'Track B has more energy. Good for building up - time your transition to ride the energy increase.'
        : 'Track B has less energy. Good for cooling down - consider transitioning during a breakdown.'
    } else {
      energyDisplay = energyDiff > 0 ? 'big jump' : 'big drop'
      energyRating = 'bad'
      energyTooltip = 'Large energy difference. This can be jarring - use a breakdown, filter sweep, or hard cut to make it intentional.'
    }

    comparison.energy = {
      valueA: Math.round(energyA * 100),
      valueB: Math.round(energyB * 100),
      display: energyDisplay,
      rating: energyRating,
      tooltip: energyTooltip
    }
  } else {
    // Fallback if no energy data
    comparison.energy = {
      display: '?',
      rating: 'neutral',
      tooltip: 'Energy data not available for these tracks.'
    }
  }

  return comparison
}

// Calculate Camelot wheel difference
function calculateCamelotDiff(camelotA, camelotB) {
  if (!camelotA || !camelotB) {
    return { display: '?', rating: 'neutral', tooltip: 'Key information not available.' }
  }

  // Parse Camelot notation (e.g., "8A" -> { number: 8, letter: 'A' })
  const parseKey = (c) => ({
    number: parseInt(c.slice(0, -1)),
    letter: c.slice(-1)
  })

  const a = parseKey(camelotA)
  const b = parseKey(camelotB)

  // Same key
  if (camelotA === camelotB) {
    return {
      display: 'same',
      rating: 'good',
      tooltip: 'Perfect key match! These tracks are in the same key and will blend harmonically.'
    }
  }

  // Same number, different letter (relative major/minor)
  if (a.number === b.number && a.letter !== b.letter) {
    return {
      display: 'relative',
      rating: 'good',
      tooltip: 'Relative major/minor keys. This creates a subtle emotional shift while staying harmonically compatible.'
    }
  }

  // Adjacent numbers (same letter) - calculate with wrap-around
  if (a.letter === b.letter) {
    const numDiff = b.number - a.number
    // Handle wrap around (1-12 is circular)
    const adjustedDiff = numDiff > 6 ? numDiff - 12 : numDiff < -6 ? numDiff + 12 : numDiff

    if (Math.abs(adjustedDiff) === 1) {
      return {
        display: adjustedDiff > 0 ? '+1' : '-1',
        rating: 'good',
        tooltip: adjustedDiff > 0
          ? 'Moving +1 on the Camelot wheel adds energy and lifts the mood. Classic DJ move.'
          : 'Moving -1 on the Camelot wheel softens the energy. Good for winding down.'
      }
    }
    if (Math.abs(adjustedDiff) === 2) {
      return {
        display: adjustedDiff > 0 ? '+2' : '-2',
        rating: 'neutral',
        tooltip: 'Two steps on the Camelot wheel creates some harmonic tension. Can work with a quick blend or careful timing.'
      }
    }
  }

  // Diagonal move (±1 number AND different letter)
  const numDiff = b.number - a.number
  const adjustedDiff = numDiff > 6 ? numDiff - 12 : numDiff < -6 ? numDiff + 12 : numDiff
  if (Math.abs(adjustedDiff) === 1 && a.letter !== b.letter) {
    return {
      display: 'diagonal',
      rating: 'neutral',
      tooltip: 'Diagonal Camelot move (±1 and major/minor switch). Creates tension but can work with quick transitions.'
    }
  }

  // Everything else is a clash
  return {
    display: 'clash',
    rating: 'bad',
    tooltip: 'These keys are far apart on the Camelot wheel. Mixing them may sound dissonant. Consider using FX, a breakdown, or a hard cut.'
  }
}
