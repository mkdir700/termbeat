/**
 * Chart generator manager - handles worker thread communication
 */

import { Worker } from 'worker_threads';
import { EventEmitter } from 'events';
import type { Chart } from '../game/types';
import type { WorkerInput, WorkerOutput } from './worker';
import path from 'path';
import { fileURLToPath } from 'url';
import { logger } from '../utils/logger';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface ChartGenerationOptions {
  audioPath: string;
  difficulty: 'easy' | 'normal' | 'hard';
  seed?: number;
  minIntervalMs?: number;
}

export class ChartGenerator extends EventEmitter {
  private worker: Worker | null = null;

  /**
   * Generate chart from audio file
   */
  public async generateChart(options: ChartGenerationOptions): Promise<Chart> {
    logger.info('chart', 'Starting chart generation', {
      audioPath: options.audioPath,
      difficulty: options.difficulty,
      seed: options.seed,
      minIntervalMs: options.minIntervalMs
    });

    return new Promise((resolve, reject) => {
      if (this.worker) {
        logger.debug('chart', 'Terminating existing worker');
	        void this.worker.terminate();
      }

      const workerData: WorkerInput = {
        audioPath: options.audioPath,
        difficulty: options.difficulty,
	        seed: options.seed ?? Math.floor(Math.random() * 1000000),
	        minIntervalMs: options.minIntervalMs ?? 120
      };

      logger.debug('chart', 'Prepared worker data', { workerData });

      // Create worker
      const workerPath = path.join(__dirname, 'worker.ts');
      logger.debug('chart', 'Creating worker', { workerPath });
      this.worker = new Worker(workerPath, { workerData });

      // Handle worker messages
      this.worker.on('message', (output: WorkerOutput) => {
        logger.trace('chart', 'Received worker message', {
          success: output.success,
          hasChart: !!output.chart,
          progress: output.progress,
          message: output.message
        });

	        if (output.success) {
          if (output.chart) {
            // Chart generation complete
            logger.info('chart', 'Chart generation completed successfully', {
              noteCount: output.chart.notes.length,
              audioLength: output.chart.audio.lengthMs,
              bpmEstimate: output.chart.meta.bpmEstimate
            });
            resolve(output.chart);
          } else if (output.progress !== undefined) {
            // Progress update
            logger.debug('chart', 'Chart generation progress', {
              progress: output.progress,
              message: output.message
            });
            this.emit('progress', output.progress, output.message);
          }
	        } else {
	          // Error occurred
	          const errorMsg = output.error ?? 'Chart generation failed';
	          logger.error('chart', 'Chart generation failed', { error: errorMsg });
	          reject(new Error(errorMsg));
	        }
      });

      // Handle worker errors
      this.worker.on('error', (error) => {
        const errorMsg = `Worker error: ${error.message}`;
        logger.error('chart', 'Worker error occurred', { error: errorMsg }, error);
        reject(new Error(errorMsg));
      });

      // Handle worker exit
      this.worker.on('exit', (code) => {
        logger.debug('chart', 'Worker exited', { code });
        if (code !== 0) {
          const errorMsg = `Worker exited with code ${code}`;
          logger.error('chart', 'Worker exited with non-zero code', { code });
          reject(new Error(errorMsg));
        }
      });

      // Set timeout for chart generation
      const timeoutMs = 60000; // 60 second timeout
      logger.debug('chart', 'Setting chart generation timeout', { timeoutMs });
      setTimeout(() => {
        if (this.worker) {
          logger.warn('chart', 'Chart generation timeout reached, terminating worker');
	          void this.worker.terminate();
	          reject(new Error('Chart generation timeout'));
        }
      }, timeoutMs);
    });
  }

  /**
   * Cancel ongoing chart generation
   */
  public cancel(): void {
    if (this.worker) {
      logger.info('chart', 'Cancelling chart generation');
	      void this.worker.terminate();
      this.worker = null;
    } else {
      logger.debug('chart', 'Cancel requested but no worker running');
    }
  }

  /**
   * Check if generation is in progress
   */
  public isGenerating(): boolean {
    return this.worker !== null;
  }
}

/**
 * Utility function to validate audio file
 */
export async function validateAudioFile(filePath: string): Promise<boolean> {
  logger.debug('file', 'Validating audio file', { filePath });

  try {
    const fs = await import('fs/promises');
    const stats = await fs.stat(filePath);

    if (!stats.isFile()) {
      logger.warn('file', 'Path is not a file', { filePath });
      return false;
    }

    // Check file extension
    const supportedExtensions = ['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac'];
    const ext = path.extname(filePath).toLowerCase();

    const isSupported = supportedExtensions.includes(ext);
    logger.debug('file', 'Audio file validation result', {
      filePath,
      extension: ext,
      isSupported,
      fileSize: stats.size
    });

    return isSupported;
  } catch (error) {
    logger.error('file', 'Error validating audio file', { filePath }, error instanceof Error ? error : undefined);
    return false;
  }
}

/**
 * Estimate chart generation time based on audio duration
 */
export function estimateGenerationTime(durationMs: number): number {
  // Rough estimate: 1 second of audio = 2 seconds of processing
  return Math.max(5000, durationMs * 2);
}
