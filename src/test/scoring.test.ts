/**
 * Unit tests for scoring system
 */

import { describe, test, beforeEach, expect } from "bun:test";
import { ScoreManager } from '../game/scoring';
import { DEFAULT_CONFIG } from '../game/types';

describe('ScoreManager', () => {
  let scoreManager: ScoreManager;

  beforeEach(() => {
    scoreManager = new ScoreManager();
  });

  test('should initialize with zero score', () => {
    const state = scoreManager.getState();
    expect(state.score).toBe(0);
    expect(state.combo).toBe(0);
    expect(state.maxCombo).toBe(0);
    expect(state.counts.Perfect).toBe(0);
    expect(state.counts.Good).toBe(0);
    expect(state.counts.Miss).toBe(0);
  });

  test('should calculate correct judgments', () => {
    const windows = DEFAULT_CONFIG.timingWindows;
    
    expect(scoreManager.calculateJudgement(10, windows)).toBe('Perfect');
    expect(scoreManager.calculateJudgement(35, windows)).toBe('Perfect');
    expect(scoreManager.calculateJudgement(36, windows)).toBe('Good');
    expect(scoreManager.calculateJudgement(90, windows)).toBe('Good');
    expect(scoreManager.calculateJudgement(91, windows)).toBe('Miss');
  });

  test('should handle perfect hits correctly', () => {
    scoreManager.processHit('Perfect', 10);
    
    const state = scoreManager.getState();
    expect(state.score).toBe(300);
    expect(state.combo).toBe(1);
    expect(state.counts.Perfect).toBe(1);
  });

  test('should handle combo correctly', () => {
    // Build combo
    for (let i = 0; i < 5; i++) {
      scoreManager.processHit('Perfect', 0);
    }
    
    let state = scoreManager.getState();
    expect(state.combo).toBe(5);
    expect(state.maxCombo).toBe(5);
    
    // Break combo
    scoreManager.processMiss();
    
    state = scoreManager.getState();
    expect(state.combo).toBe(0);
    expect(state.maxCombo).toBe(5); // Max combo should remain
  });

  test('should calculate accuracy correctly', () => {
    scoreManager.processHit('Perfect', 0);
    scoreManager.processHit('Good', 0);
    scoreManager.processMiss();
    
    expect(scoreManager.getAccuracy()).toBeCloseTo(66.67, 1);
  });

  test('should assign correct grades', () => {
    // Perfect accuracy
    scoreManager.processHit('Perfect', 0);
    expect(scoreManager.getGrade()).toBe('S');
    
    scoreManager.reset();
    
    // 80% accuracy
    scoreManager.processHit('Perfect', 0);
    scoreManager.processHit('Perfect', 0);
    scoreManager.processHit('Perfect', 0);
    scoreManager.processHit('Perfect', 0);
    scoreManager.processMiss();
    
    expect(scoreManager.getGrade()).toBe('B');
  });
});
