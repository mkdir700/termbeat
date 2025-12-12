/**
 * Note judgment and hit detection system
 */

import type { Note, Lane, Judgement, TimingWindows } from './types';
import { ScoreManager } from './scoring';

export interface HitResult {
  note: Note;
  judgement: Judgement;
  deltaMs: number;
}

export class JudgeSystem {
  private scoreManager: ScoreManager;
  private pendingNotes: Map<Lane, Note[]>;

  constructor(scoreManager: ScoreManager) {
    this.scoreManager = scoreManager;
    this.pendingNotes = new Map();
    
    // Initialize lane arrays
    for (let lane = 0; lane < 6; lane++) {
      this.pendingNotes.set(lane as Lane, []);
    }
  }

  /**
   * Add notes to the judgment system
   */
  public addNotes(notes: Note[]): void {
    // Clear existing notes
    this.pendingNotes.forEach((laneNotes) => laneNotes.length = 0);
    
    // Sort notes by time and group by lane
    const sortedNotes = [...notes].sort((a, b) => a.timeMs - b.timeMs);
    
    for (const note of sortedNotes) {
      if (!note.hit) {
        this.pendingNotes.get(note.lane)?.push(note);
      }
    }
  }

  /**
   * Process a key press for a specific lane
   */
  public processKeyPress(
    lane: Lane, 
    currentTimeMs: number, 
    timingWindows: TimingWindows
  ): HitResult | null {
    const laneNotes = this.pendingNotes.get(lane);
    if (!laneNotes || laneNotes.length === 0) {
      return null; // No notes to hit in this lane
    }

    // Find the closest hittable note
    let closestNote: Note | null = null;
    let closestDelta = Infinity;

    for (const note of laneNotes) {
      if (note.hit) {continue;}
      
      const delta = note.timeMs - currentTimeMs;
      const absDelta = Math.abs(delta);
      
      // Only consider notes within the good window
      if (absDelta <= timingWindows.goodMs && absDelta < closestDelta) {
        closestNote = note;
        closestDelta = absDelta;
      }
    }

    if (!closestNote) {
      return null; // No hittable notes
    }

    // Calculate judgment
    const deltaMs = closestNote.timeMs - currentTimeMs;
    const judgement = this.scoreManager.calculateJudgement(deltaMs, timingWindows);
    
    // Mark note as hit
    closestNote.hit = true;
    closestNote.judgement = judgement;
    
    // Remove from pending notes
    const noteIndex = laneNotes.indexOf(closestNote);
    if (noteIndex >= 0) {
      laneNotes.splice(noteIndex, 1);
    }
    
    // Update score
    this.scoreManager.processHit(judgement, deltaMs);
    
    return {
      note: closestNote,
      judgement,
      deltaMs
    };
  }

  /**
   * Check for missed notes and process them
   */
  public processMissedNotes(currentTimeMs: number, timingWindows: TimingWindows): Note[] {
    const missedNotes: Note[] = [];
    
	    this.pendingNotes.forEach((laneNotes) => {
      for (let i = laneNotes.length - 1; i >= 0; i--) {
        const note = laneNotes[i];
        
        // Check if note is past the good window
        if (currentTimeMs > note.timeMs + timingWindows.goodMs) {
          note.hit = true;
          note.judgement = "Miss";
          
          // Remove from pending
          laneNotes.splice(i, 1);
          missedNotes.push(note);
          
          // Update score
          this.scoreManager.processMiss();
        }
      }
    });
    
    return missedNotes;
  }

  /**
   * Get the next note in a lane (for visualization)
   */
  public getNextNote(lane: Lane): Note | null {
    const laneNotes = this.pendingNotes.get(lane);
    return laneNotes && laneNotes.length > 0 ? laneNotes[0] : null;
  }

  /**
   * Get all pending notes in a lane
   */
  public getPendingNotes(lane: Lane): Note[] {
	    return this.pendingNotes.get(lane) ?? [];
  }

  /**
   * Get all pending notes across all lanes
   */
  public getAllPendingNotes(): Note[] {
    const allNotes: Note[] = [];
    this.pendingNotes.forEach((laneNotes) => {
      allNotes.push(...laneNotes);
    });
    return allNotes.sort((a, b) => a.timeMs - b.timeMs);
  }

  /**
   * Reset the judgment system
   */
  public reset(): void {
    this.pendingNotes.forEach((laneNotes) => laneNotes.length = 0);
  }

  /**
   * Get count of pending notes
   */
  public getPendingCount(): number {
    let count = 0;
    this.pendingNotes.forEach((laneNotes) => {
      count += laneNotes.length;
    });
    return count;
  }
}
