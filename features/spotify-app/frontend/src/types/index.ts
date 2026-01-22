// Spotify/API types

export interface SpotifyPlaylist {
  id: string;
  name: string;
  track_count: number;
  image: string | null;
  owner: string;
}

export interface SpotifyTrack {
  spotify_id: string;
  name: string;
  artist: string;
  artist_id: string | null;
  album: string;
  album_art: string | null;
  duration_ms: number;
}

export interface AnalysisSources {
  bpm: string;      // "madmom" | "librosa"
  key: string;      // "essentia" | "librosa"
  structure: string; // "allin1" | "librosa"
  energy: string;    // "librosa"
  peaks: string;     // "librosa"
}

export interface AnalyzedTrack {
  spotify_id: string;
  name: string;
  artist: string;
  album: string;
  album_art: string | null;
  bpm: number;
  key: string;
  camelot: string;
  energy: number;
  duration: number;
  peaks: number[];
  structure: StructureSegment[];
  genre: string[] | null;
  analysis_sources?: AnalysisSources | string | null;
}

export interface StructureSegment {
  label: string;
  start: number;
  end: number;
}

export interface User {
  spotify_id: string;
  display_name: string;
  is_premium: boolean;
}

export interface ImportProgress {
  type: 'track_start' | 'step' | 'track_complete' | 'complete' | 'error';
  track?: string;
  artist?: string;
  index?: number;
  total?: number;
  step?: string;
  status?: 'complete' | 'failed' | 'already_analyzed';
  bpm?: number;
  key?: string;
  error?: string;
  message?: string;
}

export interface Stats {
  total: number;
  analyzed: number;
  pending: number;
  analyzing: number;
  failed: number;
}

// Compatibility types
export type CompatibilityLevel = 'green' | 'yellow' | 'red';

export interface Compatibility {
  bpm: {
    level: CompatibilityLevel;
    ratio: number;  // e.g., 1.02 = 102%
  };
  key: {
    level: CompatibilityLevel;
    from: string;
    to: string;
    distance: number;
  };
  energy: {
    level: CompatibilityLevel;
    delta: number;
    direction: 'up' | 'down' | 'neutral';
  };
}
