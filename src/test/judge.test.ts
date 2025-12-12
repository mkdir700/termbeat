/**
 * Unit tests for judge system
 */

import { describe, test, beforeEach, expect } from "bun:test";
import { JudgeSystem } from '../game/judge';
import { ScoreManager } from '../game/scoring';
import { Note, DEFAULT_CONFIG } from '../game/types';

describe('JudgeSystem', () => {
  let judgeSystem: JudgeSystem;
  let scoreManager: ScoreManager;

  beforeEach(() => {
    scoreManager = new ScoreManager();
    judgeSystem = new JudgeSystem(scoreManager);
  });

  test('should add notes correctly', () => {
    const notes: Note[] = [
      { id: '1', lane: 0, timeMs: 1000, hit: false },
      { id: '2', lane: 1, timeMs: 1500, hit: false }
    ];

    judgeSystem.addNotes(notes);
    expect(judgeSystem.getPendingCount()).toBe(2);
    expect(judgeSystem.getNextNote(0)?.id).toBe('1');
    expect(judgeSystem.getNextNote(1)?.id).toBe('2');
  });

  test('should process key press correctly', () => {
    const notes: Note[] = [
      { id: '1', lane: 0, timeMs: 1000, hit: false }
    ];

    judgeSystem.addNotes(notes);
    
    const result = judgeSystem.processKeyPress(0, 1020, DEFAULT_CONFIG.timingWindows);
    
    expect(result).toBeTruthy();
	    if (!result) {
	      throw new Error('Expected non-null judgement result');
	    }
	    expect(result.judgement).toBe('Perfect');
	    expect(result.deltaMs).toBe(-20);
    expect(judgeSystem.getPendingCount()).toBe(0);
  });

  test('should not hit notes outside timing window', () => {
    const notes: Note[] = [
      { id: '1', lane: 0, timeMs: 1000, hit: false }
    ];

    judgeSystem.addNotes(notes);
    
    const result = judgeSystem.processKeyPress(0, 1200, DEFAULT_CONFIG.timingWindows);
    
    expect(result).toBeNull();
    expect(judgeSystem.getPendingCount()).toBe(1);
  });

  test('should process missed notes', () => {
    const notes: Note[] = [
      { id: '1', lane: 0, timeMs: 1000, hit: false },
      { id: '2', lane: 1, timeMs: 1500, hit: false }
    ];

    judgeSystem.addNotes(notes);
    
    const missedNotes = judgeSystem.processMissedNotes(1600, DEFAULT_CONFIG.timingWindows);
    
    expect(missedNotes).toHaveLength(2);
    expect(judgeSystem.getPendingCount()).toBe(0);
  });

  test('should hit closest note in lane', () => {
    const notes: Note[] = [
      { id: '1', lane: 0, timeMs: 1000, hit: false },
      { id: '2', lane: 0, timeMs: 1100, hit: false }
    ];

    judgeSystem.addNotes(notes);
    
    const result = judgeSystem.processKeyPress(0, 1050, DEFAULT_CONFIG.timingWindows);
    
    expect(result).toBeTruthy();
	    if (!result) {
	      throw new Error('Expected non-null judgement result');
	    }
	    expect(result.note.id).toBe('1'); // Closer note should be hit
    expect(judgeSystem.getPendingCount()).toBe(1);
  });
});
