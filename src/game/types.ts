/**
 * Core data structures for TermBeat rhythm game
 */

export type Lane = 0 | 1 | 2 | 3 | 4 | 5;

export interface Note {
  id: string;
  lane: Lane;
  timeMs: number;          // Target hit time (absolute timeline)
  durationMs?: number;     // For long notes (optional)
  hit?: boolean;           // Whether note has been hit
  judgement?: Judgement;   // Judgment result if hit
}

export type Judgement = "Perfect" | "Good" | "Miss";

export interface TimingWindows {
  perfectMs: number; // e.g., 35ms
  goodMs: number;    // e.g., 90ms
}

export interface ScoreState {
  score: number;
  combo: number;
  maxCombo: number;
  counts: Record<Judgement, number>;
  lastJudgement?: Judgement;
  lastDeltaMs?: number;
}

export interface Chart {
  audio: {
    path: string;
    sampleRate: number;
    channels: number;
    lengthMs: number;
    hash: string;          // For caching
  };
  meta: {
    generatedBy: "TermBeat";
    version: string;
    bpmEstimate?: number;
    density: number;       // notes/sec overall density
    seed: number;
  };
  notes: Note[];
}

export type GameState = 
  | "Boot"
  | "SelectAudio" 
  | "Analyzing" 
  | "Ready"
  | "Playing" 
  | "Paused"
  | "Result";

export interface GameConfig {
  travelMs: number;        // Note fall time (e.g., 1800ms)
  timingWindows: TimingWindows;
  minIntervalMs: number;   // Minimum note interval (e.g., 120ms)
  offsetMs: number;        // User calibration offset
  difficulty: "easy" | "normal" | "hard";
}

export interface AudioMetadata {
  path: string;
  duration: number;
  sampleRate: number;
  channels: number;
  bitrate?: number;
  format?: string;
}

export interface AnalysisResult {
  onsets: number[];        // Detected onset times in ms
  bpmEstimate?: number;
  energy: number[];        // Energy levels for visualization
}

export interface GameStats {
  accuracy: number;        // Percentage of Perfect + Good hits
  score: number;
  maxCombo: number;
  judgements: Record<Judgement, number>;
  playTime: number;        // Total play time in ms
}

// Key mapping for 6-lane gameplay
export const LANE_KEYS: Record<string, Lane> = {
  's': 0, 'd': 1, 'f': 2,  // Left hand
  'h': 3, 'j': 4, 'k': 5   // Right hand
};

export const KEY_LANES: Record<Lane, string> = {
  0: 'S', 1: 'D', 2: 'F',
  3: 'H', 4: 'J', 5: 'K'
};

// Default game configuration
export const DEFAULT_CONFIG: GameConfig = {
  travelMs: 1800,
  timingWindows: {
    perfectMs: 35,
    goodMs: 90
  },
  minIntervalMs: 120,
  offsetMs: 0,
  difficulty: "normal"
};

// Difficulty presets
export const DIFFICULTY_PRESETS: Record<string, Partial<GameConfig>> = {
  easy: {
    travelMs: 2200,
    timingWindows: { perfectMs: 50, goodMs: 120 },
    minIntervalMs: 150
  },
  normal: {
    travelMs: 1800,
    timingWindows: { perfectMs: 35, goodMs: 90 },
    minIntervalMs: 120
  },
  hard: {
    travelMs: 1400,
    timingWindows: { perfectMs: 25, goodMs: 70 },
    minIntervalMs: 100
  }
};
