import { useRef, useEffect, useState, useCallback } from 'react';
import WaveSurfer from 'wavesurfer.js';
import RegionsPlugin from 'wavesurfer.js/dist/plugins/regions.js';
import type { StructureSegment } from '../types';

interface WaveformProps {
  peaks: number[];
  structure?: StructureSegment[];
  duration: number;
  height?: number;
  mini?: boolean;
  currentTime?: number;
  onSeek?: (time: number) => void;
  zoomable?: boolean;
}

const SECTION_COLORS: Record<string, string> = {
  intro: '#4ade80',   // green
  verse: '#60a5fa',   // blue
  chorus: '#f472b6',  // pink
  bridge: '#fbbf24',  // amber
  outro: '#a78bfa',   // purple
  inst: '#06b6d4',    // cyan
  solo: '#f97316',    // orange
};

// Parse JSON strings from database
function parseJsonField<T>(value: T | string | null | undefined): T | undefined {
  if (!value) return undefined;
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return undefined; }
  }
  return value;
}

export function Waveform({
  peaks: rawPeaks,
  structure: rawStructure,
  duration,
  height = 80,
  mini = false,
  currentTime,
  onSeek,
  zoomable = false,
}: WaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<RegionsPlugin | null>(null);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverSection, setHoverSection] = useState<StructureSegment | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isReady, setIsReady] = useState(false);

  // Parse JSON strings from database
  const peaks: number[] = parseJsonField<number[]>(rawPeaks) || [];
  const structure: StructureSegment[] | undefined = parseJsonField<StructureSegment[]>(rawStructure);

  // Format time helper
  const formatTime = useCallback((seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }, []);

  // Initialize WaveSurfer
  useEffect(() => {
    if (!containerRef.current || peaks.length === 0) return;

    // Clean up existing instance
    if (wavesurferRef.current) {
      wavesurferRef.current.destroy();
    }

    // Create regions plugin for structure segments
    const regions = RegionsPlugin.create();
    regionsRef.current = regions;

    // Create WaveSurfer instance
    const ws = WaveSurfer.create({
      container: containerRef.current,
      height: height,
      waveColor: mini ? '#3b82f6' : '#64748b',
      progressColor: '#7c3aed',
      cursorColor: '#ffffff',
      cursorWidth: 2,
      barWidth: mini ? 2 : 3,
      barGap: 1,
      barRadius: 2,
      normalize: true,
      interact: !!onSeek,
      hideScrollbar: true,
      plugins: mini ? [] : [regions],
    });

    wavesurferRef.current = ws;

    // Load peaks data - wavesurfer expects peaks in a specific format
    // We need to create a "fake" audio duration and load peaks
    ws.load('', [peaks], duration);

    ws.on('ready', () => {
      setIsReady(true);

      // Add structure regions after ready
      if (structure && !mini && regionsRef.current) {
        structure.forEach((seg) => {
          const color = SECTION_COLORS[seg.label] || '#6b7280';
          regionsRef.current?.addRegion({
            start: seg.start,
            end: seg.end,
            color: color + '30', // 30 = ~19% opacity in hex
            drag: false,
            resize: false,
            content: mini ? undefined : seg.label,
            contentEditable: false,
          });
        });
      }
    });

    // Handle seek
    ws.on('click', (relativeX: number) => {
      if (!onSeek) return;
      let time = relativeX * duration;

      // Snap to structure boundaries if close (within 2% of duration)
      if (structure) {
        for (const seg of structure) {
          if (Math.abs(time - seg.start) < duration * 0.02) {
            time = seg.start;
            break;
          }
        }
      }

      onSeek(time);
    });

    // Handle hover for tooltip
    ws.on('interaction', (time: number) => {
      setHoverTime(time);
      if (structure) {
        const section = structure.find(s => time >= s.start && time < s.end);
        setHoverSection(section || null);
      }
    });

    return () => {
      ws.destroy();
      wavesurferRef.current = null;
      regionsRef.current = null;
      setIsReady(false);
    };
  }, [peaks, duration, height, mini, onSeek, structure]);

  // Update playhead position when currentTime changes
  useEffect(() => {
    if (!wavesurferRef.current || !isReady || currentTime === undefined) return;

    // Seek to the current time (as a ratio)
    const ratio = currentTime / duration;
    if (ratio >= 0 && ratio <= 1) {
      wavesurferRef.current.seekTo(ratio);
    }
  }, [currentTime, duration, isReady]);

  // Handle zoom
  useEffect(() => {
    if (!wavesurferRef.current || !isReady || !zoomable) return;
    try {
      // Only zoom if wavesurfer has loaded something
      if (wavesurferRef.current.getDuration() > 0) {
        wavesurferRef.current.zoom(zoom * 100);
      }
    } catch (e) {
      // Ignore zoom errors if audio not fully loaded
      console.debug('Zoom skipped - audio not ready');
    }
  }, [zoom, isReady, zoomable]);

  // Zoom controls
  const handleZoomIn = () => setZoom(z => Math.min(z * 1.5, 10));
  const handleZoomOut = () => setZoom(z => Math.max(z / 1.5, 1));
  const handleZoomReset = () => setZoom(1);

  // Handle mouse leave
  const handleMouseLeave = () => {
    setHoverTime(null);
    setHoverSection(null);
  };

  return (
    <div className="waveform-wrapper" style={{ position: 'relative' }}>
      {/* Zoom controls */}
      {zoomable && !mini && (
        <div className="waveform-zoom-controls">
          <button onClick={handleZoomOut} disabled={zoom <= 1} title="Zoom out">−</button>
          <span className="zoom-level">{Math.round(zoom * 100)}%</span>
          <button onClick={handleZoomIn} disabled={zoom >= 10} title="Zoom in">+</button>
          {zoom > 1 && (
            <button onClick={handleZoomReset} className="zoom-reset" title="Reset zoom">Reset</button>
          )}
        </div>
      )}

      {/* Waveform container */}
      <div
        ref={containerRef}
        className={`waveform-container ${mini ? 'mini' : ''}`}
        style={{
          cursor: onSeek ? 'pointer' : 'default',
          minHeight: height,
        }}
        onMouseLeave={handleMouseLeave}
      />

      {/* Hover tooltip */}
      {hoverTime !== null && !mini && (
        <div
          className="waveform-tooltip"
          style={{
            left: `${(hoverTime / duration) * 100}%`,
          }}
        >
          {formatTime(hoverTime)}
          {hoverSection && ` • ${hoverSection.label}`}
        </div>
      )}

      {/* Time markers */}
      {!mini && (
        <div className="waveform-time-markers">
          <span>0:00</span>
          <span>{formatTime(duration)}</span>
        </div>
      )}

      {/* Loading state */}
      {peaks.length === 0 && (
        <div className="waveform-loading">
          No waveform data
        </div>
      )}
    </div>
  );
}

// Mini waveform component for track lists
export function MiniWaveform({
  peaks,
  structure,
  duration
}: {
  peaks: number[];
  structure?: StructureSegment[];
  duration: number;
}) {
  return (
    <Waveform
      peaks={peaks}
      structure={structure}
      duration={duration}
      height={40}
      mini={true}
    />
  );
}
