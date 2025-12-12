/**
 * Audio analysis for automatic chart generation
 * MVP implementation using energy peak detection
 */

import type { AnalysisResult } from '../game/types';
import { ANALYSIS } from '../game/constants';

export interface AnalysisOptions {
  frameSize: number;
  hopSize: number;
  sampleRate: number;
  minIntervalMs: number;
  densityTarget: number;
  minDensity?: number;      // Minimum notes per second
  sensitivity?: number;      // Detection sensitivity (0.0 - 1.0)
}

export class AudioAnalyzer {
  /**
   * Analyze audio samples and detect onsets using improved energy peak detection
   */
  public static analyzeAudio(
    samples: Float32Array,
    options: AnalysisOptions
  ): AnalysisResult {
    const {
      frameSize,
      hopSize,
      sampleRate,
      minIntervalMs,
      densityTarget,
      minDensity = densityTarget * 0.5,  // Default: 50% of target
      sensitivity = 0.6  // Default sensitivity
    } = options;

    const durationMs = (samples.length / sampleRate) * 1000;

    // Calculate energy for each frame
    const energyFrames = this.calculateEnergyFrames(samples, frameSize, hopSize);

    // Smooth energy to reduce noise
    const smoothedEnergy = this.smoothEnergy(energyFrames, ANALYSIS.ENERGY_SMOOTHING_WINDOW);

    // Detect peaks using adaptive threshold
    const peaks = this.detectAdaptivePeaks(smoothedEnergy, sensitivity);

    // Convert frame indices to time in milliseconds
    const onsets = peaks.map((frameIndex) => {
      const sampleIndex = frameIndex * hopSize;
      return (sampleIndex / sampleRate) * 1000;
    });

    // Filter onsets by minimum interval
    const filteredOnsets = this.filterByMinInterval(onsets, minIntervalMs);

    // Apply intelligent density control
    const finalOnsets = this.intelligentDensityControl(
      filteredOnsets,
      smoothedEnergy,
      densityTarget,
      minDensity,
      durationMs,
      hopSize,
      sampleRate
    );

    // Estimate BPM from onset intervals
    const bpmEstimate = this.estimateBPM(finalOnsets);

    return {
      onsets: finalOnsets,
      bpmEstimate,
      energy: smoothedEnergy
    };
  }

  /**
   * Calculate short-time energy for each frame
   */
  private static calculateEnergyFrames(
    samples: Float32Array,
    frameSize: number,
    hopSize: number
  ): number[] {
    const energyFrames: number[] = [];

    for (let i = 0; i + frameSize <= samples.length; i += hopSize) {
      let energy = 0;

      for (let j = 0; j < frameSize; j++) {
        const sample = samples[i + j] ?? 0;
        energy += sample * sample;
      }

      energyFrames.push(energy / frameSize); // Normalize by frame size
    }

    return energyFrames;
  }

  /**
   * Smooth energy using moving average
   */
  private static smoothEnergy(energy: number[], windowSize: number): number[] {
    const smoothed: number[] = [];
    const halfWindow = Math.floor(windowSize / 2);

    for (let i = 0; i < energy.length; i++) {
      let sum = 0;
      let count = 0;

      for (let j = Math.max(0, i - halfWindow); j <= Math.min(energy.length - 1, i + halfWindow); j++) {
        sum += energy[j] ?? 0;
        count++;
      }

      smoothed.push(sum / count);
    }

    return smoothed;
  }

  /**
   * Detect peaks in energy signal (legacy method)
   */
  private static detectEnergyPeaks(energy: number[], thresholdRatio: number): number[] {
    const peaks: number[] = [];
    const maxEnergy = Math.max(...energy);
    const threshold = maxEnergy * thresholdRatio;

    for (let i = 1; i < energy.length - 1; i++) {
      const current = energy[i] ?? 0;
      const prev = energy[i - 1] ?? 0;
      const next = energy[i + 1] ?? 0;

      // Check if it's a local maximum above threshold
      if (current > prev && current > next && current > threshold) {
        peaks.push(i);
      }
    }

    return peaks;
  }

  /**
   * Detect peaks using adaptive local threshold
   * This method adjusts threshold based on local energy levels
   */
  private static detectAdaptivePeaks(energy: number[], sensitivity: number): number[] {
    const peaks: number[] = [];
    const windowSize = ANALYSIS.ADAPTIVE_THRESHOLD_WINDOW;
    const halfWindow = Math.floor(windowSize / 2);

    // Global statistics
    const maxEnergy = Math.max(...energy);
    const meanEnergy = energy.reduce((sum, e) => sum + e, 0) / energy.length;

    for (let i = 1; i < energy.length - 1; i++) {
      const current = energy[i] ?? 0;
      const prev = energy[i - 1] ?? 0;
      const next = energy[i + 1] ?? 0;

      // Calculate local mean energy
      let localSum = 0;
      let localCount = 0;
      for (let j = Math.max(0, i - halfWindow); j <= Math.min(energy.length - 1, i + halfWindow); j++) {
        localSum += energy[j] ?? 0;
        localCount++;
      }
      const localMean = localSum / localCount;

      // Adaptive threshold: combination of local and global statistics
      // Higher sensitivity = lower threshold = more notes
      const globalThreshold = maxEnergy * (0.5 - sensitivity * 0.3); // 0.2 to 0.5
      const localThreshold = localMean * (1.5 - sensitivity * 0.5); // 1.0 to 1.5
      const threshold = Math.max(globalThreshold, localThreshold, meanEnergy * 0.5);

      // Check if it's a local maximum above adaptive threshold
      if (current > prev && current > next && current > threshold) {
        peaks.push(i);
      }
    }

    return peaks;
  }

  /**
   * Filter onsets by minimum interval
   */
  private static filterByMinInterval(onsets: number[], minIntervalMs: number): number[] {
    if (onsets.length === 0) {return onsets;}

    const firstOnset = onsets[0];
    if (firstOnset === undefined) {return [];}

    const filtered: number[] = [firstOnset];

    for (let i = 1; i < onsets.length; i++) {
      const currentOnset = onsets[i];
      const lastFiltered = filtered[filtered.length - 1];

      if (currentOnset !== undefined && lastFiltered !== undefined) {
        const timeDiff = currentOnset - lastFiltered;
        if (timeDiff >= minIntervalMs) {
          filtered.push(currentOnset);
        }
      }
    }

    return filtered;
  }

  /**
   * Control note density to match target (legacy method)
   */
  private static controlDensity(
    onsets: number[],
    targetDensity: number,
    durationMs: number
  ): number[] {
    const targetNoteCount = Math.floor((durationMs / 1000) * targetDensity);

    if (onsets.length <= targetNoteCount) {
      return onsets; // Already at or below target
    }

    // Select most prominent onsets
    // For MVP, we'll just take evenly spaced onsets
    const step = onsets.length / targetNoteCount;
    const selected: number[] = [];

    for (let i = 0; i < targetNoteCount; i++) {
      const index = Math.floor(i * step);
      const onset = onsets[index];
      if (onset !== undefined) {
        selected.push(onset);
      }
    }

    return selected;
  }

  /**
   * Intelligent density control that preserves strong beats
   * and ensures minimum note distribution
   */
  private static intelligentDensityControl(
    onsets: number[],
    energy: number[],
    targetDensity: number,
    minDensity: number,
    durationMs: number,
    hopSize: number,
    sampleRate: number
  ): number[] {
    const targetNoteCount = Math.floor((durationMs / 1000) * targetDensity);
    const minNoteCount = Math.floor((durationMs / 1000) * minDensity);

    // If we have fewer notes than minimum, return all
    if (onsets.length <= minNoteCount) {
      return onsets;
    }

    // If we're within target range, return all
    if (onsets.length <= targetNoteCount) {
      return onsets;
    }

    // Calculate energy strength for each onset
    const onsetStrengths = onsets.map(timeMs => {
      const sampleIndex = (timeMs / 1000) * sampleRate;
      const frameIndex = Math.floor(sampleIndex / hopSize);
      return {
        timeMs,
        strength: energy[frameIndex] ?? 0
      };
    });

    // Sort by strength (descending)
    onsetStrengths.sort((a, b) => b.strength - a.strength);

    // Take the strongest notes up to target count
    const selected = onsetStrengths
      .slice(0, targetNoteCount)
      .map(o => o.timeMs)
      .sort((a, b) => a - b); // Re-sort by time

    // Ensure minimum distribution: divide song into segments
    // and ensure each segment has at least some notes
    const segmentCount = Math.ceil(durationMs / 10000); // 10-second segments
    const minNotesPerSegment = Math.max(1, Math.floor(minNoteCount / segmentCount));

    const segments: number[][] = Array.from({ length: segmentCount }, () => []);

    // Distribute selected notes into segments
    for (const onset of selected) {
      const segmentIndex = Math.min(
        Math.floor(onset / (durationMs / segmentCount)),
        segmentCount - 1
      );
      segments[segmentIndex]?.push(onset);
    }

    // Fill empty or sparse segments with additional notes from original onsets
    const result = [...selected];
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      if (!segment || segment.length < minNotesPerSegment) {
        const segmentStart = i * (durationMs / segmentCount);
        const segmentEnd = (i + 1) * (durationMs / segmentCount);

        // Find onsets in this segment that weren't selected
        const availableOnsets = onsets.filter(
          onset => onset >= segmentStart && onset < segmentEnd && !result.includes(onset)
        );

        // Add the strongest available onsets to meet minimum
        const needed = minNotesPerSegment - (segment?.length ?? 0);
        const toAdd = availableOnsets
          .map(timeMs => {
            const sampleIndex = (timeMs / 1000) * sampleRate;
            const frameIndex = Math.floor(sampleIndex / hopSize);
            return { timeMs, strength: energy[frameIndex] ?? 0 };
          })
          .sort((a, b) => b.strength - a.strength)
          .slice(0, needed)
          .map(o => o.timeMs);

        result.push(...toAdd);
      }
    }

    // Sort final result by time
    return result.sort((a, b) => a - b);
  }

  /**
   * Estimate BPM from onset intervals
   */
  private static estimateBPM(onsets: number[]): number | undefined {
    if (onsets.length < 4) {return undefined;}

    // Calculate intervals between consecutive onsets
    const intervals: number[] = [];
    for (let i = 1; i < onsets.length; i++) {
      const current = onsets[i];
      const prev = onsets[i - 1];
      if (current !== undefined && prev !== undefined) {
        intervals.push(current - prev);
      }
    }
    
    // Find most common interval (simplified histogram)
    const intervalCounts = new Map<number, number>();
    const tolerance = 50; // ms tolerance for grouping intervals
    
    for (const interval of intervals) {
      const roundedInterval = Math.round(interval / tolerance) * tolerance;
	      intervalCounts.set(roundedInterval, (intervalCounts.get(roundedInterval) ?? 0) + 1);
    }
    
    // Find most frequent interval
    let mostCommonInterval = 0;
    let maxCount = 0;
    
    for (const [interval, count] of intervalCounts) {
      if (count > maxCount) {
        maxCount = count;
        mostCommonInterval = interval;
      }
    }
    
    if (mostCommonInterval > 0) {
      const bpm = 60000 / mostCommonInterval; // Convert ms to BPM
      
      // Clamp to reasonable range
      if (bpm >= ANALYSIS.BPM_RANGE[0] && bpm <= ANALYSIS.BPM_RANGE[1]) {
        return Math.round(bpm);
      }
    }
    
    return undefined;
  }
}
