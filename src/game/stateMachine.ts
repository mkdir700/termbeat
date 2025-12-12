/**
 * Game state machine for TermBeat
 * Manages transitions between Boot → SelectAudio → Analyzing → Ready → Playing → Result
 */

import { EventEmitter } from 'events';
import type { GameState, Chart, GameConfig, GameStats } from './types';
import { logger } from '../utils/logger';

export interface GameStateData {
  selectedAudioPath?: string;
  chart?: Chart;
  config: GameConfig;
  stats?: GameStats;
  error?: string;
  analysisProgress?: number;
  readyCountdown?: number;
}

export class GameStateMachine extends EventEmitter {
  private currentState: GameState = 'Boot';
  private data: GameStateData;

  constructor(initialConfig: GameConfig) {
    super();
    this.data = {
      config: initialConfig
    };

    logger.debug('state', 'GameStateMachine initialized', {
      initialState: this.currentState,
      config: initialConfig
    });
  }

  /**
   * Get current state
   */
  public getState(): GameState {
    return this.currentState;
  }

  /**
   * Get state data
   */
  public getData(): Readonly<GameStateData> {
    return { ...this.data };
  }

  /**
   * Transition to a new state
   */
  public transition(newState: GameState, updateData?: Partial<GameStateData>): void {
    const oldState = this.currentState;

    logger.debug('state', 'Attempting state transition', {
      from: oldState,
      to: newState,
      updateData: updateData ? Object.keys(updateData) : undefined
    });

    // Validate transition
    if (!this.isValidTransition(oldState, newState)) {
      const error = `Invalid transition from ${oldState} to ${newState}`;
      logger.error('state', 'Invalid state transition attempted', { from: oldState, to: newState });
      throw new Error(error);
    }

    // Update data
    if (updateData) {
      logger.debug('state', 'Updating state data', {
        keys: Object.keys(updateData),
        data: updateData
      });
      this.data = { ...this.data, ...updateData };
    }

    // Perform transition
    this.currentState = newState;
    logger.info('state', 'State transition completed', {
      from: oldState,
      to: newState,
      dataKeys: Object.keys(this.data)
    });

    // Emit events
    this.emit('stateChange', newState, oldState, this.data);
    this.emit(newState, this.data);

    // Handle state entry actions
    this.handleStateEntry(newState);
  }

  /**
   * Check if transition is valid
   */
  private isValidTransition(from: GameState, to: GameState): boolean {
    const validTransitions: Record<GameState, GameState[]> = {
      'Boot': ['SelectAudio'],
      'SelectAudio': ['Analyzing', 'Boot'],
      'Analyzing': ['Ready', 'SelectAudio'],
      'Ready': ['Playing', 'SelectAudio'],
      'Playing': ['Paused', 'Result', 'SelectAudio'],
      'Paused': ['Playing', 'SelectAudio'],
      'Result': ['SelectAudio', 'Boot']
    };

    return validTransitions[from]?.includes(to) || false;
  }

  /**
   * Handle state entry actions
   */
  private handleStateEntry(state: GameState): void {
    logger.debug('state', 'Handling state entry', { state });

    switch (state) {
      case 'Boot':
        this.handleBootEntry();
        break;
      case 'SelectAudio':
        this.handleSelectAudioEntry();
        break;
      case 'Analyzing':
        this.handleAnalyzingEntry();
        break;
      case 'Ready':
        this.handleReadyEntry();
        break;
      case 'Playing':
        this.handlePlayingEntry();
        break;
      case 'Paused':
        this.handlePausedEntry();
        break;
      case 'Result':
        this.handleResultEntry();
        break;
    }

    logger.debug('state', 'State entry handling completed', { state });
  }

  private handleBootEntry(): void {
    logger.debug('state', 'Handling Boot state entry');
    // Initialize game systems
    this.data.error = undefined;
    this.data.stats = undefined;
    this.data.chart = undefined;
    this.data.selectedAudioPath = undefined;
    logger.debug('state', 'Boot state initialized - data cleared');
  }

  private handleSelectAudioEntry(): void {
    logger.debug('state', 'Handling SelectAudio state entry');
    // Clear previous session data
    this.data.chart = undefined;
    this.data.stats = undefined;
    this.data.error = undefined;
    this.data.analysisProgress = undefined;
    logger.debug('state', 'SelectAudio state initialized - previous session data cleared');
  }

  private handleAnalyzingEntry(): void {
    logger.debug('state', 'Handling Analyzing state entry', {
      selectedAudioPath: this.data.selectedAudioPath
    });
    // Reset analysis progress
    this.data.analysisProgress = 0;
    this.data.error = undefined;
    logger.debug('state', 'Analyzing state initialized - progress reset');
  }

  private handleReadyEntry(): void {
    // Start countdown
    this.data.readyCountdown = 3;
    this.startReadyCountdown();
  }

  private handlePlayingEntry(): void {
    // Initialize game stats
    this.data.stats = {
      accuracy: 100,
      score: 0,
      maxCombo: 0,
      judgements: { Perfect: 0, Good: 0, Miss: 0 },
      playTime: 0
    };
  }

  private handlePausedEntry(): void {
    // Pause logic handled by game loop
  }

  private handleResultEntry(): void {
    // Results are already in this.data.stats
  }

  /**
   * Start ready countdown
   */
  private startReadyCountdown(): void {
    const countdown = () => {
      if (this.currentState !== 'Ready') {return;}
      
	      const currentCountdown = this.data.readyCountdown ?? 0;
	      if (currentCountdown > 0) {
	        this.data.readyCountdown = currentCountdown - 1;
	        this.emit('countdownTick', this.data.readyCountdown);
	        
	        if ((this.data.readyCountdown ?? 0) > 0) {
	          setTimeout(countdown, 1000);
	        } else {
	          // Countdown finished, start playing
	          this.transition('Playing');
	        }
	      }
    };
    
    setTimeout(countdown, 1000);
  }

  /**
   * Update analysis progress
   */
  public updateAnalysisProgress(progress: number, message?: string): void {
    if (this.currentState === 'Analyzing') {
      this.data.analysisProgress = progress;
      this.emit('analysisProgress', progress, message);
    }
  }

  /**
   * Set error and transition to appropriate state
   */
  public setError(error: string, fallbackState: GameState = 'SelectAudio'): void {
    logger.error('state', 'Error occurred in state machine', {
      currentState: this.currentState,
      error,
      fallbackState
    });

    this.data.error = error;
    this.emit('error', error);

    if (this.isValidTransition(this.currentState, fallbackState)) {
      logger.debug('state', 'Transitioning to fallback state due to error', { fallbackState });
      this.transition(fallbackState);
    } else {
      logger.warn('state', 'Cannot transition to fallback state', {
        currentState: this.currentState,
        fallbackState
      });
    }
  }

  /**
   * Update game stats during play
   */
  public updateStats(stats: Partial<GameStats>): void {
    if (this.currentState === 'Playing' && this.data.stats) {
      this.data.stats = { ...this.data.stats, ...stats };
      this.emit('statsUpdate', this.data.stats);
    }
  }

  /**
   * Reset state machine
   */
  public reset(): void {
    this.transition('Boot');
  }
}
