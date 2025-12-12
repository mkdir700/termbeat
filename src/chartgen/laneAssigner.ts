/**
 * Lane assignment system for distributing notes across 6 lanes
 * Implements hand balance and cooldown strategies
 */

import type { Lane, Note } from '../game/types.js';
import { LANE_ASSIGNMENT } from '../game/constants.js';

export interface LaneAssignmentOptions {
  cooldownMs: number;
  handBalanceWindow: number;
  seed: number;
}

export class LaneAssigner {
  private rng: () => number;
  private lastLaneTimes: Map<Lane, number>;

  constructor(private options: LaneAssignmentOptions) {
    // Simple seeded random number generator
    let {seed} = options;
    this.rng = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    this.lastLaneTimes = new Map();
    for (let lane = 0; lane < 6; lane++) {
      this.lastLaneTimes.set(lane as Lane, -Infinity);
    }
  }

  /**
   * Assign lanes to onset times
   */
  public assignLanes(onsetTimes: number[]): Note[] {
    const notes: Note[] = [];
    
    for (let i = 0; i < onsetTimes.length; i++) {
      const timeMs = onsetTimes[i];
      const lane = this.selectLane(timeMs, notes.slice(Math.max(0, i - this.options.handBalanceWindow)));
      
      notes.push({
        id: `note_${i}`,
        lane,
        timeMs,
        hit: false
      });

      this.lastLaneTimes.set(lane, timeMs);
    }

    return notes;
  }

  /**
   * Select the best lane for a note at given time
   */
  private selectLane(timeMs: number, recentNotes: Note[]): Lane {
    // Calculate lane scores based on multiple factors
    const laneScores = new Map<Lane, number>();
    
    for (let lane = 0; lane < 6; lane++) {
      const l = lane as Lane;
      let score = 1.0;
      
      // Cooldown penalty
	      const lastTime = this.lastLaneTimes.get(l) ?? -Infinity;
      const timeSinceLastUse = timeMs - lastTime;
      if (timeSinceLastUse < this.options.cooldownMs) {
        score *= 0.1; // Heavy penalty for recent use
      }
      
      // Hand balance factor
      const handBalance = this.calculateHandBalance(recentNotes, l);
      score *= handBalance;
      
      // Add some randomness
      score *= (0.8 + this.rng() * 0.4);
      
      laneScores.set(l, score);
    }
    
    // Select lane with highest score
    let bestLane: Lane = 0;
    let bestScore = -1;
    
    for (const [lane, score] of laneScores) {
      if (score > bestScore) {
        bestScore = score;
        bestLane = lane;
      }
    }
    
    return bestLane;
  }

  /**
   * Calculate hand balance factor for lane selection
   */
  private calculateHandBalance(recentNotes: Note[], candidateLane: Lane): number {
    if (recentNotes.length === 0) {return 1.0;}
    
    const isLeftHand = (lane: Lane) => (LANE_ASSIGNMENT.LEFT_LANES as readonly Lane[]).includes(lane);
    const candidateIsLeft = isLeftHand(candidateLane);
    
    // Count recent notes by hand
    let leftCount = 0;
    let rightCount = 0;
    
    for (const note of recentNotes) {
      if (isLeftHand(note.lane)) {
        leftCount++;
      } else {
        rightCount++;
      }
    }
    
    // Calculate current imbalance
    const totalRecent = leftCount + rightCount;
    const leftRatio = leftCount / totalRecent;
    const rightRatio = rightCount / totalRecent;
    
    // Prefer the underused hand
    if (candidateIsLeft) {
      // Prefer left if right is overused
      return rightRatio > 0.6 ? 1.5 : (leftRatio > 0.6 ? 0.5 : 1.0);
    } else {
      // Prefer right if left is overused
      return leftRatio > 0.6 ? 1.5 : (rightRatio > 0.6 ? 0.5 : 1.0);
    }
  }

  /**
   * Post-process notes to avoid problematic patterns
   */
  public postProcessNotes(notes: Note[]): Note[] {
    const processed = [...notes];
    
    // Fix consecutive same-lane notes
    for (let i = 1; i < processed.length; i++) {
      const current = processed[i];
      const previous = processed[i - 1];
      
      if (current.lane === previous.lane) {
        const timeDiff = current.timeMs - previous.timeMs;
        
        // If notes are too close, reassign current note
        if (timeDiff < this.options.cooldownMs) {
          current.lane = this.findAlternativeLane(current.lane, current.timeMs, processed.slice(0, i));
        }
      }
    }
    
    return processed;
  }

  /**
   * Find alternative lane when reassignment is needed
   */
	  private findAlternativeLane(avoidLane: Lane, timeMs: number, _previousNotes: Note[]): Lane {
    const candidates: Lane[] = [];
    
    for (let lane = 0; lane < 6; lane++) {
      if (lane !== avoidLane) {
        candidates.push(lane as Lane);
      }
    }
    
    // Prefer lanes from the same hand first
    const isLeftHand = (lane: Lane) => (LANE_ASSIGNMENT.LEFT_LANES as readonly Lane[]).includes(lane);
    const avoidIsLeft = isLeftHand(avoidLane);
    
    const sameHandCandidates = candidates.filter((lane) => isLeftHand(lane) === avoidIsLeft);
    const otherHandCandidates = candidates.filter((lane) => isLeftHand(lane) !== avoidIsLeft);
    
    // Try same hand first, then other hand
    const orderedCandidates = [...sameHandCandidates, ...otherHandCandidates];
    
    // Return first available candidate
    for (const candidate of orderedCandidates) {
	      const lastTime = this.lastLaneTimes.get(candidate) ?? -Infinity;
      if (timeMs - lastTime >= this.options.cooldownMs / 2) {
        return candidate;
      }
    }
    
    // If all lanes are on cooldown, return the least recently used
    return orderedCandidates[0];
  }

  /**
   * Reset lane assignment state
   */
  public reset(): void {
    for (let lane = 0; lane < 6; lane++) {
      this.lastLaneTimes.set(lane as Lane, -Infinity);
    }
  }
}
