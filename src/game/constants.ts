/**
 * Game constants and configuration values
 */

// Game dimensions and layout
export const GAME_DIMENSIONS = {
  LANES: 6,
  MIN_TERMINAL_WIDTH: 80,
  MIN_TERMINAL_HEIGHT: 24,
  TARGET_ROW_OFFSET: 3,  // Distance from bottom for hit line
  LANE_WIDTH: 8,         // Characters per lane
  LANE_SPACING: 2        // Spacing between lanes
} as const;

// Timing and performance
export const TIMING = {
  GAME_LOOP_FPS: 60,
  FRAME_TIME_MS: 1000 / 60,
  MAX_FRAME_SKIP: 5,
  AUDIO_BUFFER_SIZE: 4096,
  ANALYSIS_FRAME_SIZE: 2048,
  ANALYSIS_HOP_SIZE: 512
} as const;

// Scoring system
export const SCORING = {
  PERFECT_SCORE: 300,
  GOOD_SCORE: 100,
  MISS_SCORE: 0,
  COMBO_MULTIPLIER_THRESHOLD: 10,
  MAX_COMBO_MULTIPLIER: 4
} as const;

// Visual elements
export const VISUAL = {
  NOTE_CHAR: '●',
  HIT_LINE_CHAR: '═',
  LANE_SEPARATOR: '│',
  EMPTY_CHAR: ' ',
  PERFECT_COLOR: 'cyan',
  GOOD_COLOR: 'yellow',
  MISS_COLOR: 'red',
  COMBO_COLOR: 'green'
} as const;

// Audio analysis parameters
export const ANALYSIS = {
  ENERGY_SMOOTHING_WINDOW: 5,
  PEAK_THRESHOLD_RATIO: 0.35,  // Lowered from 0.6 to detect more notes
  ADAPTIVE_THRESHOLD_WINDOW: 20, // Frames for local adaptive threshold
  MIN_PEAK_DISTANCE_MS: 50,
  SPECTRAL_FLUX_THRESHOLD: 0.1,
  BPM_RANGE: [60, 200] as [number, number],
  ANALYSIS_FRAME_SIZE: 2048,
  ANALYSIS_HOP_SIZE: 512,
  DENSITY_TARGET: {
    easy: 2.0,    // notes per second
    normal: 3.5,
    hard: 5.0
  },
  MIN_DENSITY: {
    easy: 1.0,    // minimum notes per second
    normal: 1.5,
    hard: 2.5
  },
  // Sensitivity: how aggressive to detect notes (0.0 - 1.0)
  SENSITIVITY: {
    easy: 0.5,
    normal: 0.6,
    hard: 0.8
  }
} as const;

// Lane assignment strategies
export const LANE_ASSIGNMENT = {
  COOLDOWN_MS: 200,        // Avoid same lane repetition
  HAND_BALANCE_WINDOW: 8,  // Consider last N notes for balance
  LEFT_LANES: [0, 1, 2] as const,
  RIGHT_LANES: [3, 4, 5] as const
} as const;

// File and caching
export const FILES = {
  CHART_CACHE_DIR: '.termbeat_cache',
  SUPPORTED_AUDIO_FORMATS: [
    '.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac'
  ],
  MAX_CACHE_SIZE_MB: 100,
  CACHE_VERSION: '1.0'
} as const;

// Error messages
export const ERRORS = {
  AUDIO_NOT_FOUND: 'Audio file not found',
  AUDIO_UNSUPPORTED: 'Unsupported audio format',
  FFMPEG_NOT_FOUND: 'ffmpeg not found in PATH',
  TERMINAL_TOO_SMALL: 'Terminal window too small',
  ANALYSIS_FAILED: 'Audio analysis failed',
  PLAYBACK_FAILED: 'Audio playback failed'
} as const;

// CLI messages
export const MESSAGES = {
  WELCOME: '🎵 Welcome to TermBeat!',
  SELECT_AUDIO: 'Select an audio file to play:',
  ANALYZING: 'Analyzing audio and generating chart...',
  READY: 'Get ready! Game starts in',
  PAUSED: 'Game Paused - Press ESC to resume',
  GAME_OVER: 'Game Complete!',
  CALIBRATION: 'Use +/- to adjust timing offset',
  ERROR_GENERIC: 'Unknow Error'
} as const;
