import { useMemo, useState } from 'react';
import type { AnalyzedTrack, AnalysisSources, Compatibility, CompatibilityLevel } from '../types';
import { Waveform } from './Waveform';
import { CamelotWheel } from './CamelotWheel';
import { reanalyzeTrack } from '../api';

interface CompareTabProps {
  track1: AnalyzedTrack | null;
  track2: AnalyzedTrack | null;
  onClearSlot: (slot: 1 | 2) => void;
  onSeek?: (track: AnalyzedTrack, time: number) => void;
  currentTime1?: number;
  currentTime2?: number;
  userId?: string;
  onReanalyze?: () => void;
}

// Camelot wheel positions for distance calculation
const CAMELOT_POSITIONS: Record<string, number> = {
  '1A': 0, '1B': 0.5,
  '2A': 1, '2B': 1.5,
  '3A': 2, '3B': 2.5,
  '4A': 3, '4B': 3.5,
  '5A': 4, '5B': 4.5,
  '6A': 5, '6B': 5.5,
  '7A': 6, '7B': 6.5,
  '8A': 7, '8B': 7.5,
  '9A': 8, '9B': 8.5,
  '10A': 9, '10B': 9.5,
  '11A': 10, '11B': 10.5,
  '12A': 11, '12B': 11.5,
};

function getCamelotDistance(key1: string, key2: string): number {
  const pos1 = CAMELOT_POSITIONS[key1];
  const pos2 = CAMELOT_POSITIONS[key2];
  if (pos1 === undefined || pos2 === undefined) return 99;

  // Same key or relative major/minor (A/B at same number)
  if (Math.abs(pos1 - pos2) < 0.6) return 0;

  // Calculate circular distance
  const diff = Math.abs(pos1 - pos2);
  const circularDiff = Math.min(diff, 12 - diff);

  return Math.floor(circularDiff);
}

function calculateCompatibility(track1: AnalyzedTrack, track2: AnalyzedTrack): Compatibility {
  // BPM compatibility
  const bpmRatio = track2.bpm / track1.bpm;
  const bpmDiff = Math.abs(1 - bpmRatio);
  let bpmLevel: CompatibilityLevel = 'green';
  if (bpmDiff > 0.1) bpmLevel = 'red';
  else if (bpmDiff > 0.05) bpmLevel = 'yellow';

  // Key compatibility (Camelot)
  const keyDistance = getCamelotDistance(track1.camelot, track2.camelot);
  let keyLevel: CompatibilityLevel = 'green';
  if (keyDistance > 2) keyLevel = 'red';
  else if (keyDistance > 1) keyLevel = 'yellow';

  // Energy compatibility
  const energyDelta = track2.energy - track1.energy;
  const absEnergyDelta = Math.abs(energyDelta);
  let energyLevel: CompatibilityLevel = 'green';
  if (absEnergyDelta > 0.4) energyLevel = 'red';
  else if (absEnergyDelta > 0.2) energyLevel = 'yellow';

  return {
    bpm: { level: bpmLevel, ratio: bpmRatio },
    key: { level: keyLevel, from: track1.camelot, to: track2.camelot, distance: keyDistance },
    energy: {
      level: energyLevel,
      delta: energyDelta,
      direction: energyDelta > 0.05 ? 'up' : energyDelta < -0.05 ? 'down' : 'neutral',
    },
  };
}

// Helper to parse JSON strings from database
function parseJsonField<T>(value: T | string | null | undefined): T | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return undefined; }
  }
  return value;
}

// Library badge colors
const LIBRARY_BADGES: Record<string, { color: string; label: string }> = {
  madmom: { color: '#22c55e', label: 'M' },   // green - neural network
  essentia: { color: '#3b82f6', label: 'E' }, // blue - Krumhansl-Schmuckler
  allin1: { color: '#a855f7', label: 'A' },   // purple - deep learning
  librosa: { color: '#666', label: 'L' },     // gray - fallback
};

function TrackSlot({
  track,
  slotNumber,
  onClear,
  onSeek,
  currentTime,
  userId,
  onReanalyze,
}: {
  track: AnalyzedTrack | null;
  slotNumber: 1 | 2;
  onClear: () => void;
  onSeek?: (time: number) => void;
  currentTime?: number;
  userId?: string;
  onReanalyze?: () => void;
}) {
  const [reanalyzing, setReanalyzing] = useState(false);
  const [showSources, setShowSources] = useState(false);

  if (!track) {
    return (
      <div className="track-slot empty">
        <div className="slot-placeholder">
          Click a track to load into Slot {slotNumber}
        </div>
      </div>
    );
  }

  // Parse fields that might be JSON strings from DB
  const genre = parseJsonField<string[]>(track.genre) || [];
  const sources = parseJsonField<AnalysisSources>(track.analysis_sources);

  const handleReanalyze = async () => {
    if (!userId) return;
    setReanalyzing(true);
    try {
      await reanalyzeTrack(track.spotify_id, userId);
      onClear(); // Clear the slot since track is being re-analyzed
      onReanalyze?.(); // Refresh the library
    } catch (err) {
      console.error('Re-analyze failed:', err);
    }
    setReanalyzing(false);
  };

  return (
    <div className="track-slot">
      <div className="slot-header">
        <div className="track-identity">
          {track.album_art && <img src={track.album_art} alt="" className="slot-album-art" />}
          <div>
            <div className="track-name">{track.name}</div>
            <div className="track-artist">{track.artist}</div>
          </div>
        </div>
        <div className="slot-actions">
          {userId && (
            <button
              className="reanalyze-btn"
              onClick={handleReanalyze}
              disabled={reanalyzing}
              title="Re-analyze this track"
            >
              {reanalyzing ? '...' : '↻'}
            </button>
          )}
          <button className="clear-btn" onClick={onClear}>✕</button>
        </div>
      </div>

      <div className="slot-waveform">
        <Waveform
          peaks={track.peaks}
          structure={track.structure}
          duration={track.duration}
          height={100}
          currentTime={currentTime}
          onSeek={onSeek}
          zoomable={true}
        />
      </div>

      <div className="slot-stats">
        <div className="stat">
          <span className="label">BPM</span>
          <span className="value">{track.bpm}</span>
        </div>
        <div className="stat">
          <span className="label">Key</span>
          <span className="value">{track.camelot}</span>
        </div>
        <div className="stat">
          <span className="label">Energy</span>
          <span className="value">{Math.round(track.energy * 100)}%</span>
        </div>
        <div className="stat">
          <span className="label">Duration</span>
          <span className="value">{Math.floor(track.duration / 60)}:{String(Math.floor(track.duration % 60)).padStart(2, '0')}</span>
        </div>
      </div>

      {genre.length > 0 && (
        <div className="slot-genres">
          {genre.slice(0, 3).map(g => (
            <span key={g} className="genre-tag">{g}</span>
          ))}
        </div>
      )}

      {/* Analysis Sources Badge/Info */}
      <div className="analysis-info">
        <button
          className="analysis-info-btn"
          onClick={() => setShowSources(!showSources)}
          title="View analysis details"
        >
          {sources ? (
            <>
              <span
                className="lib-badge"
                style={{ background: LIBRARY_BADGES[sources.bpm]?.color || '#666' }}
                title={`BPM: ${sources.bpm}`}
              >
                {LIBRARY_BADGES[sources.bpm]?.label || '?'}
              </span>
              <span
                className="lib-badge"
                style={{ background: LIBRARY_BADGES[sources.key]?.color || '#666' }}
                title={`Key: ${sources.key}`}
              >
                {LIBRARY_BADGES[sources.key]?.label || '?'}
              </span>
              <span
                className="lib-badge"
                style={{ background: LIBRARY_BADGES[sources.structure]?.color || '#666' }}
                title={`Structure: ${sources.structure}`}
              >
                {LIBRARY_BADGES[sources.structure]?.label || '?'}
              </span>
            </>
          ) : (
            <span className="no-sources">ℹ</span>
          )}
        </button>

        {showSources && sources && (
          <div className="analysis-sources-popup">
            <div className="sources-title">Analysis Libraries</div>
            <div className="source-row">
              <span className="source-feature">BPM:</span>
              <span className="source-lib" style={{ color: LIBRARY_BADGES[sources.bpm]?.color }}>
                {sources.bpm}
              </span>
            </div>
            <div className="source-row">
              <span className="source-feature">Key:</span>
              <span className="source-lib" style={{ color: LIBRARY_BADGES[sources.key]?.color }}>
                {sources.key}
              </span>
            </div>
            <div className="source-row">
              <span className="source-feature">Structure:</span>
              <span className="source-lib" style={{ color: LIBRARY_BADGES[sources.structure]?.color }}>
                {sources.structure}
              </span>
            </div>
            <div className="source-row">
              <span className="source-feature">Energy:</span>
              <span className="source-lib" style={{ color: LIBRARY_BADGES[sources.energy]?.color }}>
                {sources.energy}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CompatibilityPanel({
  compatibility,
  track1Key,
  track2Key
}: {
  compatibility: Compatibility;
  track1Key?: string;
  track2Key?: string;
}) {
  const [colorMode, setColorMode] = useState<'hsl' | 'fifths'>('hsl');
  const colorClass = (level: CompatibilityLevel) => `compat-${level}`;

  return (
    <div className="compatibility-panel">
      <h3>Compatibility</h3>

      {/* Camelot Wheel */}
      <div className="camelot-section">
        <CamelotWheel
          track1Key={track1Key}
          track2Key={track2Key}
          size={180}
          colorMode={colorMode}
        />
        <div className="color-mode-toggle">
          <button
            className={colorMode === 'hsl' ? 'active' : ''}
            onClick={() => setColorMode('hsl')}
            title="Colors rotate around the wheel"
          >
            HSL
          </button>
          <button
            className={colorMode === 'fifths' ? 'active' : ''}
            onClick={() => setColorMode('fifths')}
            title="Colors follow Circle of Fifths"
          >
            Fifths
          </button>
        </div>
      </div>

      <div className={`compat-item ${colorClass(compatibility.bpm.level)}`}>
        <span className="compat-label">BPM</span>
        <span className="compat-value">
          {Math.round(compatibility.bpm.ratio * 100)}%
        </span>
        <span className="compat-detail">
          {compatibility.bpm.level === 'green' && 'Perfect match'}
          {compatibility.bpm.level === 'yellow' && 'Use keylock'}
          {compatibility.bpm.level === 'red' && 'Too different'}
        </span>
      </div>

      <div className={`compat-item ${colorClass(compatibility.key.level)}`}>
        <span className="compat-label">Key</span>
        <span className="compat-value">
          {compatibility.key.from} → {compatibility.key.to}
        </span>
        <span className="compat-detail">
          {compatibility.key.level === 'green' && 'Harmonic'}
          {compatibility.key.level === 'yellow' && 'Some tension'}
          {compatibility.key.level === 'red' && 'Key clash'}
        </span>
      </div>

      <div className={`compat-item ${colorClass(compatibility.energy.level)}`}>
        <span className="compat-label">Energy</span>
        <span className="compat-value">
          {compatibility.energy.direction === 'up' && '↑'}
          {compatibility.energy.direction === 'down' && '↓'}
          {compatibility.energy.direction === 'neutral' && '→'}
          {' '}
          {compatibility.energy.delta > 0 ? '+' : ''}{Math.round(compatibility.energy.delta * 100)}%
        </span>
        <span className="compat-detail">
          {compatibility.energy.level === 'green' && 'Smooth'}
          {compatibility.energy.level === 'yellow' && 'Noticeable'}
          {compatibility.energy.level === 'red' && 'Jarring'}
        </span>
      </div>
    </div>
  );
}

export function CompareTab({
  track1,
  track2,
  onClearSlot,
  onSeek,
  currentTime1,
  currentTime2,
  userId,
  onReanalyze,
}: CompareTabProps) {
  const compatibility = useMemo(() => {
    if (!track1 || !track2) return null;
    return calculateCompatibility(track1, track2);
  }, [track1, track2]);

  return (
    <div className="compare-tab">
      <div className="compare-slots">
        <TrackSlot
          track={track1}
          slotNumber={1}
          onClear={() => onClearSlot(1)}
          onSeek={track1 && onSeek ? (t) => onSeek(track1, t) : undefined}
          currentTime={currentTime1}
          userId={userId}
          onReanalyze={onReanalyze}
        />

        {compatibility && (
          <CompatibilityPanel
            compatibility={compatibility}
            track1Key={track1?.camelot}
            track2Key={track2?.camelot}
          />
        )}

        <TrackSlot
          track={track2}
          slotNumber={2}
          onClear={() => onClearSlot(2)}
          onSeek={track2 && onSeek ? (t) => onSeek(track2, t) : undefined}
          currentTime={currentTime2}
          userId={userId}
          onReanalyze={onReanalyze}
        />
      </div>

      {!track1 && !track2 && (
        <div className="compare-hint">
          Select tracks from the Import tab to compare them
        </div>
      )}
    </div>
  );
}
