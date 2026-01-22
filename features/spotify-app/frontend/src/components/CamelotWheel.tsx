import React, { useMemo } from 'react';

interface CamelotWheelProps {
  track1Key?: string;  // e.g., "8A", "11B"
  track2Key?: string;
  size?: number;
  colorMode?: 'hsl' | 'fifths';  // HSL hue rotation or Circle of Fifths
}

// Camelot positions around the wheel (0-11 for numbers 1-12)
const CAMELOT_ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];

// Circle of Fifths order for traditional coloring
// Starting from C (8B) and moving through fifths
const FIFTHS_ORDER = ['8', '3', '10', '5', '12', '7', '2', '9', '4', '11', '6', '1'];

// Get HSL color for a Camelot position
function getHslColor(num: number, isMinor: boolean): string {
  // Map 1-12 to hue 0-330 (leaving gap before wrap)
  const hue = ((num - 1) / 12) * 360;
  const saturation = isMinor ? 50 : 70;  // A (minor) = muted, B (major) = vibrant
  const lightness = isMinor ? 45 : 55;
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

// Get Circle of Fifths color
function getFifthsColor(num: number, isMinor: boolean): string {
  const fifthsIndex = FIFTHS_ORDER.indexOf(String(num));
  // Rainbow through fifths order
  const hue = (fifthsIndex / 12) * 360;
  const saturation = isMinor ? 50 : 70;
  const lightness = isMinor ? 45 : 55;
  return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
}

// Parse Camelot key like "8A" or "11B"
function parseKey(key: string): { num: number; isMinor: boolean } | null {
  const match = key.match(/^(\d+)([AB])$/i);
  if (!match) return null;
  return {
    num: parseInt(match[1], 10),
    isMinor: match[2].toUpperCase() === 'A'
  };
}

// Calculate distance between two keys on the wheel
function getKeyDistance(key1: string, key2: string): number {
  const k1 = parseKey(key1);
  const k2 = parseKey(key2);
  if (!k1 || !k2) return 99;

  // Same number, different mode (A/B) = 0 distance
  if (k1.num === k2.num) return 0;

  // Circular distance
  const diff = Math.abs(k1.num - k2.num);
  return Math.min(diff, 12 - diff);
}

export function CamelotWheel({
  track1Key,
  track2Key,
  size = 200,
  colorMode = 'hsl'
}: CamelotWheelProps) {
  const center = size / 2;
  const outerRadius = size * 0.45;
  const innerRadius = size * 0.28;
  const labelRadius = size * 0.37;

  // Get color function based on mode
  const getColor = colorMode === 'hsl' ? getHslColor : getFifthsColor;

  // Parse the keys
  const key1 = track1Key ? parseKey(track1Key) : null;
  const key2 = track2Key ? parseKey(track2Key) : null;

  // Calculate compatibility
  const distance = track1Key && track2Key ? getKeyDistance(track1Key, track2Key) : null;
  const compatLevel = distance === null ? null : distance <= 1 ? 'green' : distance <= 2 ? 'yellow' : 'red';

  // Generate wheel segments
  const segments = useMemo(() => {
    const segs: React.ReactNode[] = [];
    const segmentAngle = 360 / 12;

    CAMELOT_ORDER.forEach((numStr, i) => {
      const num = parseInt(numStr, 10);
      const startAngle = (i * segmentAngle - 90) * (Math.PI / 180); // Start at top
      const endAngle = ((i + 1) * segmentAngle - 90) * (Math.PI / 180);

      // Outer segment (B - Major)
      const outerPath = describeArc(center, center, innerRadius + (outerRadius - innerRadius) * 0.5, outerRadius, startAngle, endAngle);
      // Inner segment (A - Minor)
      const innerPath = describeArc(center, center, innerRadius, innerRadius + (outerRadius - innerRadius) * 0.5, startAngle, endAngle);

      const isKey1Outer = key1?.num === num && !key1.isMinor;
      const isKey1Inner = key1?.num === num && key1.isMinor;
      const isKey2Outer = key2?.num === num && !key2.isMinor;
      const isKey2Inner = key2?.num === num && key2.isMinor;

      // Compatible zone highlighting (±1 from either key)
      const isCompatibleWithKey1 = key1 && (Math.abs(key1.num - num) <= 1 || Math.abs(key1.num - num) >= 11);
      const isCompatibleWithKey2 = key2 && (Math.abs(key2.num - num) <= 1 || Math.abs(key2.num - num) >= 11);

      segs.push(
        <g key={`seg-${num}`}>
          {/* Outer (B - Major) */}
          <path
            d={outerPath}
            fill={getColor(num, false)}
            stroke="#1a1a1a"
            strokeWidth={1.5}
            opacity={isCompatibleWithKey1 || isCompatibleWithKey2 ? 1 : 0.4}
            className={isKey1Outer || isKey2Outer ? 'segment-active' : ''}
          />
          {/* Inner (A - Minor) */}
          <path
            d={innerPath}
            fill={getColor(num, true)}
            stroke="#1a1a1a"
            strokeWidth={1.5}
            opacity={isCompatibleWithKey1 || isCompatibleWithKey2 ? 1 : 0.4}
            className={isKey1Inner || isKey2Inner ? 'segment-active' : ''}
          />
        </g>
      );
    });

    return segs;
  }, [key1, key2, center, innerRadius, outerRadius, getColor]);

  // Generate labels
  const labels = useMemo(() => {
    const lbls: React.ReactNode[] = [];
    const segmentAngle = 360 / 12;

    CAMELOT_ORDER.forEach((numStr, i) => {
      const num = parseInt(numStr, 10);
      const midAngle = ((i + 0.5) * segmentAngle - 90) * (Math.PI / 180);
      const x = center + labelRadius * Math.cos(midAngle);
      const y = center + labelRadius * Math.sin(midAngle);

      lbls.push(
        <text
          key={`label-${num}`}
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#fff"
          fontSize={size * 0.06}
          fontWeight="bold"
          style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}
        >
          {num}
        </text>
      );
    });

    return lbls;
  }, [center, labelRadius, size]);

  // Track position markers
  const markers = useMemo(() => {
    const mkrs: React.ReactNode[] = [];

    const addMarker = (key: { num: number; isMinor: boolean } | null, label: string, isTrack1: boolean) => {
      if (!key) return;
      const i = key.num - 1;
      const segmentAngle = 360 / 12;
      const midAngle = ((i + 0.5) * segmentAngle - 90) * (Math.PI / 180);
      const radius = key.isMinor
        ? innerRadius + (outerRadius - innerRadius) * 0.25
        : innerRadius + (outerRadius - innerRadius) * 0.75;
      const x = center + radius * Math.cos(midAngle);
      const y = center + radius * Math.sin(midAngle);

      mkrs.push(
        <g key={`marker-${label}`}>
          {/* Marker circle */}
          <circle
            cx={x}
            cy={y}
            r={size * 0.05}
            fill={isTrack1 ? '#7c3aed' : '#00d4ff'}
            stroke="#fff"
            strokeWidth={2}
          />
          {/* Track label */}
          <text
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#fff"
            fontSize={size * 0.04}
            fontWeight="bold"
          >
            {label}
          </text>
        </g>
      );
    };

    addMarker(key1, '1', true);
    addMarker(key2, '2', false);

    return mkrs;
  }, [key1, key2, center, innerRadius, outerRadius, size]);

  return (
    <div className="camelot-wheel">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Background */}
        <circle cx={center} cy={center} r={outerRadius + 2} fill="#1a1a1a" />

        {/* Segments */}
        {segments}

        {/* Center hole */}
        <circle cx={center} cy={center} r={innerRadius - 2} fill="#0d0d0d" />

        {/* Labels */}
        {labels}

        {/* A/B labels in center */}
        <text
          x={center}
          y={center - size * 0.05}
          textAnchor="middle"
          fill="#666"
          fontSize={size * 0.05}
        >
          B (outer)
        </text>
        <text
          x={center}
          y={center + size * 0.05}
          textAnchor="middle"
          fill="#666"
          fontSize={size * 0.05}
        >
          A (inner)
        </text>

        {/* Track markers */}
        {markers}
      </svg>

      {/* Compatibility indicator */}
      {distance !== null && (
        <div className={`camelot-compat compat-${compatLevel}`}>
          {compatLevel === 'green' && 'Harmonic match'}
          {compatLevel === 'yellow' && 'Some tension'}
          {compatLevel === 'red' && `${distance} steps apart`}
        </div>
      )}
    </div>
  );
}

// Helper function to describe an arc path
function describeArc(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
): string {
  const innerStart = {
    x: cx + innerR * Math.cos(startAngle),
    y: cy + innerR * Math.sin(startAngle)
  };
  const innerEnd = {
    x: cx + innerR * Math.cos(endAngle),
    y: cy + innerR * Math.sin(endAngle)
  };
  const outerStart = {
    x: cx + outerR * Math.cos(startAngle),
    y: cy + outerR * Math.sin(startAngle)
  };
  const outerEnd = {
    x: cx + outerR * Math.cos(endAngle),
    y: cy + outerR * Math.sin(endAngle)
  };

  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;

  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x} ${innerStart.y}`,
    'Z'
  ].join(' ');
}
