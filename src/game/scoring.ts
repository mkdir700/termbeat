/**
 * Scoring and judgment system for TermBeat
 */

import type { Judgement, ScoreState, TimingWindows } from './types';
import { SCORING } from './constants';

export class ScoreManager {
  private state: ScoreState;

  constructor() {
    this.state = {
      score: 0,
      combo: 0,
      maxCombo: 0,
      counts: {
        Perfect: 0,
        Good: 0,
        Miss: 0
      }
    };
  }

  /**
   * Calculate judgment based on timing delta
   */
  public calculateJudgement(deltaMs: number, windows: TimingWindows): Judgement {
    const absDelta = Math.abs(deltaMs);
    
    if (absDelta <= windows.perfectMs) {
      return "Perfect";
    } else if (absDelta <= windows.goodMs) {
      return "Good";
    } else {
      return "Miss";
    }
  }

  /**
   * Process a hit and update score
   */
  public processHit(judgement: Judgement, deltaMs: number): void {
    this.state.lastJudgement = judgement;
    this.state.lastDeltaMs = deltaMs;
    this.state.counts[judgement]++;

    if (judgement === "Miss") {
      this.state.combo = 0;
    } else {
      this.state.combo++;
      this.state.maxCombo = Math.max(this.state.maxCombo, this.state.combo);
      
      // Calculate score with combo multiplier
      const baseScore = this.getBaseScore(judgement);
      const multiplier = this.getComboMultiplier();
      this.state.score += Math.floor(baseScore * multiplier);
    }
  }

  /**
   * Process a miss (note passed without hit)
   */
  public processMiss(): void {
    this.processHit("Miss", 0);
  }

  /**
   * Get base score for judgment
   */
  private getBaseScore(judgement: Judgement): number {
    switch (judgement) {
      case "Perfect": return SCORING.PERFECT_SCORE;
      case "Good": return SCORING.GOOD_SCORE;
      case "Miss": return SCORING.MISS_SCORE;
    }
  }

  /**
   * Calculate combo multiplier
   */
  private getComboMultiplier(): number {
    if (this.state.combo < SCORING.COMBO_MULTIPLIER_THRESHOLD) {
      return 1.0;
    }
    
    const multiplierSteps = Math.floor(
      (this.state.combo - SCORING.COMBO_MULTIPLIER_THRESHOLD) / 
      SCORING.COMBO_MULTIPLIER_THRESHOLD
    );
    
    return Math.min(
      1.0 + (multiplierSteps * 0.1), 
      SCORING.MAX_COMBO_MULTIPLIER
    );
  }

  /**
   * Calculate accuracy percentage
   */
  public getAccuracy(): number {
    const totalHits = this.state.counts.Perfect + this.state.counts.Good + this.state.counts.Miss;
    if (totalHits === 0) {return 100;}
    
    const successfulHits = this.state.counts.Perfect + this.state.counts.Good;
    return (successfulHits / totalHits) * 100;
  }

  /**
   * Get current score state
   */
  public getState(): Readonly<ScoreState> {
    return { ...this.state };
  }

  /**
   * Reset score state
   */
  public reset(): void {
    this.state = {
      score: 0,
      combo: 0,
      maxCombo: 0,
      counts: {
        Perfect: 0,
        Good: 0,
        Miss: 0
      }
    };
  }

  /**
   * Get grade based on accuracy
   */
  public getGrade(): string {
    const accuracy = this.getAccuracy();
    
    if (accuracy >= 95) {return "S";}
    if (accuracy >= 90) {return "A";}
    if (accuracy >= 80) {return "B";}
    if (accuracy >= 70) {return "C";}
    if (accuracy >= 60) {return "D";}
    return "F";
  }

  /**
   * Format score for display
   */
  public formatScore(): string {
    return this.state.score.toLocaleString();
  }

  /**
   * Format accuracy for display
   */
  public formatAccuracy(): string {
    return `${this.getAccuracy().toFixed(1)}%`;
  }
}
