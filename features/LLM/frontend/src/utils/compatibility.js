/**
 * Compatibility calculation utilities for DJ track matching.
 *
 * Weights: BPM 35%, Key 35%, Genre 15%, Energy 15%
 *
 * Ratings:
 * - 'good': avgScore >= 1.5 (tracks work well together)
 * - 'neutral': avgScore >= 0.8 (workable with care)
 * - 'bad': avgScore < 0.8 (likely clash)
 */

const WEIGHTS = { bpm: 0.35, key: 0.35, genre: 0.15, energy: 0.15 }

// Thresholds
const BPM_GOOD_THRESHOLD = 6    // % difference for good match
const BPM_OKAY_THRESHOLD = 10   // % difference for neutral match
const ENERGY_GOOD_THRESHOLD = 20  // % difference for good match
const ENERGY_OKAY_THRESHOLD = 50  // % difference for neutral match

/**
 * Extract BPM value from analysis object
 */
export function getBpm(analysis) {
  if (!analysis?.bpm) return null
  if (typeof analysis.bpm === 'object') {
    return analysis.bpm.allin1 || analysis.bpm.essentia
  }
  return analysis.bpm
}

/**
 * Extract primary genre from analysis object
 */
export function getGenre(analysis) {
  const g = analysis?.genres?.[0]
  return typeof g === 'string' ? g : g?.label
}

/**
 * Calculate average energy across all segments and stems
 */
export function getAverageEnergy(analysis) {
  if (!analysis?.structure?.length) return null

  let total = 0, count = 0
  for (const seg of analysis.structure) {
    if (seg.energy) {
      for (const stem of ['vocals', 'drums', 'bass', 'other']) {
        if (seg.energy[stem] !== undefined) {
          total += seg.energy[stem]
          count++
        }
      }
    }
  }
  return count > 0 ? total / count : null
}

/**
 * Calculate BPM compatibility score (0, 1, or 2)
 */
export function getBpmScore(analysisA, analysisB) {
  const bpmA = getBpm(analysisA)
  const bpmB = getBpm(analysisB)

  if (!bpmA || !bpmB) return 1 // neutral if missing

  const bpmDiff = Math.abs((bpmB - bpmA) / bpmA) * 100
  if (bpmDiff <= BPM_GOOD_THRESHOLD) return 2
  if (bpmDiff <= BPM_OKAY_THRESHOLD) return 1
  return 0
}

/**
 * Calculate Camelot key compatibility score (0, 1, or 2)
 */
export function getKeyScore(analysisA, analysisB) {
  const camelotA = analysisA?.camelot
  const camelotB = analysisB?.camelot

  if (!camelotA || !camelotB) return 1 // neutral if missing

  if (camelotA === camelotB) return 2 // same key

  try {
    const numA = parseInt(camelotA.slice(0, -1))
    const numB = parseInt(camelotB.slice(0, -1))
    const letterA = camelotA.slice(-1)
    const letterB = camelotB.slice(-1)

    const numDiff = Math.abs(numB - numA)
    const adjustedDiff = numDiff > 6 ? 12 - numDiff : numDiff

    // Same key letter with +/-1 number, or same number with different letter (relative major/minor)
    if (adjustedDiff <= 1 || (adjustedDiff === 0 && letterA !== letterB)) return 2
    if (adjustedDiff <= 2) return 1
    return 0
  } catch {
    return 1 // can't parse, assume neutral
  }
}

/**
 * Calculate genre compatibility score (0, 1, or 2)
 */
export function getGenreScore(analysisA, analysisB) {
  const genreA = getGenre(analysisA)
  const genreB = getGenre(analysisB)

  if (!genreA || !genreB) return 1 // neutral if missing
  return genreA === genreB ? 2 : 1
}

/**
 * Calculate energy compatibility score (0, 1, or 2)
 */
export function getEnergyScore(analysisA, analysisB) {
  const energyA = getAverageEnergy(analysisA)
  const energyB = getAverageEnergy(analysisB)

  if (energyA === null || energyB === null) return 1 // neutral if missing

  const energyDiff = Math.abs((energyB - energyA) / energyA) * 100
  if (energyDiff <= ENERGY_GOOD_THRESHOLD) return 2
  if (energyDiff <= ENERGY_OKAY_THRESHOLD) return 1
  return 0
}

/**
 * Calculate all individual compatibility scores
 * Returns object with bpm, key, genre, energy scores (each 0-2)
 */
export function getCompatibilityScores(analysisA, analysisB) {
  return {
    bpm: getBpmScore(analysisA, analysisB),
    key: getKeyScore(analysisA, analysisB),
    genre: getGenreScore(analysisA, analysisB),
    energy: getEnergyScore(analysisA, analysisB),
  }
}

/**
 * Calculate weighted average compatibility score (0-2)
 */
export function getWeightedScore(analysisA, analysisB) {
  const scores = getCompatibilityScores(analysisA, analysisB)

  let totalScore = 0
  let totalWeight = 0

  for (const [category, weight] of Object.entries(WEIGHTS)) {
    if (scores[category] !== undefined) {
      totalScore += scores[category] * weight
      totalWeight += weight
    }
  }

  return totalWeight > 0 ? totalScore / totalWeight : 0
}

/**
 * Get compatibility rating string: 'good', 'neutral', or 'bad'
 */
export function getCompatibilityRating(analysisA, analysisB) {
  if (!analysisA || !analysisB) return null

  const avgScore = getWeightedScore(analysisA, analysisB)

  if (avgScore >= 1.5) return 'good'
  if (avgScore >= 0.8) return 'neutral'
  return 'bad'
}

/**
 * Get detailed compatibility info for UI display
 */
export function getCompatibilityDetails(analysisA, analysisB) {
  if (!analysisA || !analysisB) return null

  const scores = getCompatibilityScores(analysisA, analysisB)
  const rating = getCompatibilityRating(analysisA, analysisB)

  return {
    scores,
    rating,
    bpmA: getBpm(analysisA),
    bpmB: getBpm(analysisB),
    camelotA: analysisA.camelot,
    camelotB: analysisB.camelot,
  }
}
