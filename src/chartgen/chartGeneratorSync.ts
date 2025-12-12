/**
 * Synchronous chart generator - runs in main thread (for development/testing)
 */

import { FFmpegProcessor } from '../audio/ffmpeg';
import { AudioAnalyzer } from './analyzer';
import { LaneAssigner } from './laneAssigner';
import type { Chart, AudioMetadata } from '../game/types';
import { ANALYSIS } from '../game/constants';
import { logger } from '../utils/logger';

export interface ChartGenerationOptions {
  audioPath: string;
  difficulty: 'easy' | 'normal' | 'hard';
  seed?: number;
  minIntervalMs?: number;
  onProgress?: (progress: number, message: string) => void;
}

export class ChartGeneratorSync {
  public async generateChart(options: ChartGenerationOptions): Promise<Chart> {
    const { audioPath, difficulty, seed, minIntervalMs, onProgress } = options;
    const actualSeed = seed ?? Math.floor(Math.random() * 1000000);

    try {
      logger.info('chart', 'Starting synchronous chart generation', {
        audioPath,
        difficulty,
        seed: actualSeed,
      });

      // Step 1: Extract metadata
      onProgress?.(10, 'Extracting audio metadata...');
      const metadata: AudioMetadata = await FFmpegProcessor.getMetadata(audioPath);
      logger.debug('chart', 'Metadata extracted', metadata);

      // Step 2: Extract samples for analysis
      onProgress?.(30, 'Extracting audio data...');
      const samples = await FFmpegProcessor.extractSamplesForAnalysis(audioPath, 22050);
      logger.debug('chart', 'Samples extracted', {
        sampleCount: samples.length,
      });

      // Step 3: Analyze audio
      onProgress?.(50, 'Analyzing audio patterns...');
      const analysisOptions = {
        frameSize: ANALYSIS.ANALYSIS_FRAME_SIZE,
        hopSize: ANALYSIS.ANALYSIS_HOP_SIZE,
        sampleRate: 22050,
        minIntervalMs: minIntervalMs ?? 120,
        densityTarget: ANALYSIS.DENSITY_TARGET[difficulty],
        minDensity: ANALYSIS.MIN_DENSITY[difficulty],
        sensitivity: ANALYSIS.SENSITIVITY[difficulty],
      };

      const analysisResult = AudioAnalyzer.analyzeAudio(samples, analysisOptions);
      logger.debug('chart', 'Analysis complete', {
        onsetCount: analysisResult.onsets.length,
        bpm: analysisResult.bpmEstimate,
      });

      // Step 4: Assign lanes
      onProgress?.(70, 'Assigning lanes...');
      const laneAssigner = new LaneAssigner({
        cooldownMs: 200,
        handBalanceWindow: 8,
        seed: actualSeed,
      });

      const notes = laneAssigner.assignLanes(analysisResult.onsets);
      const processedNotes = laneAssigner.postProcessNotes(notes);
      logger.debug('chart', 'Lanes assigned', { noteCount: processedNotes.length });

      // Step 5: Create audio hash
      onProgress?.(90, 'Finalizing chart...');
      const audioHash = await FFmpegProcessor.createAudioHash(audioPath);

      // Step 6: Create chart
      onProgress?.(100, 'Chart generation complete!');
      const chart: Chart = {
        audio: {
          path: audioPath,
          sampleRate: metadata.sampleRate,
          channels: metadata.channels,
          lengthMs: metadata.duration,
          hash: audioHash,
        },
        meta: {
          generatedBy: 'TermBeat',
          version: '1.0.0',
          density: processedNotes.length / (metadata.duration / 1000),
          seed: actualSeed,
        },
        notes: processedNotes,
      };

      logger.info('chart', 'Chart generation completed', {
        noteCount: processedNotes.length,
        audioLength: metadata.duration,
      });

      return chart;
    } catch (error) {
      logger.error('chart', 'Chart generation failed', { error });
      throw error;
    }
  }
}

