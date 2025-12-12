/**
 * Worker thread for CPU-intensive chart generation
 */

import { parentPort, workerData } from 'worker_threads';
import { FFmpegProcessor } from '../audio/ffmpeg';
import { AudioAnalyzer } from './analyzer';
import { LaneAssigner } from './laneAssigner';
import type { Chart, AudioMetadata } from '../game/types';
import { ANALYSIS } from '../game/constants';

export interface WorkerInput {
  audioPath: string;
  difficulty: 'easy' | 'normal' | 'hard';
  seed: number;
  minIntervalMs: number;
}

export interface WorkerOutput {
  success: boolean;
  chart?: Chart;
  error?: string;
  progress?: number;
  message?: string;
}

async function generateChart(input: WorkerInput): Promise<void> {
  try {
    const { audioPath, difficulty, seed, minIntervalMs } = input;
    
    // Report progress
    const reportProgress = (progress: number, message?: string) => {
      parentPort?.postMessage({
        success: true,
        progress,
        message
      } as WorkerOutput);
    };

    reportProgress(10, 'Extracting audio metadata...');
    
    // Get audio metadata
    const metadata: AudioMetadata = await FFmpegProcessor.getMetadata(audioPath);
    
    reportProgress(20, 'Decoding audio to PCM...');
    
    // Extract samples for analysis
    const samples = await FFmpegProcessor.extractSamplesForAnalysis(audioPath, 22050);
    
    reportProgress(40, 'Analyzing audio for onsets...');
    
    // Analyze audio
    const analysisOptions = {
      frameSize: ANALYSIS.ANALYSIS_FRAME_SIZE,
      hopSize: ANALYSIS.ANALYSIS_HOP_SIZE,
      sampleRate: 22050,
      minIntervalMs,
      densityTarget: ANALYSIS.DENSITY_TARGET[difficulty],
      minDensity: ANALYSIS.MIN_DENSITY[difficulty],
      sensitivity: ANALYSIS.SENSITIVITY[difficulty],
    };

    const analysisResult = AudioAnalyzer.analyzeAudio(samples, analysisOptions);
    
    reportProgress(70, 'Assigning notes to lanes...');
    
    // Assign lanes
    const laneAssigner = new LaneAssigner({
      cooldownMs: 200,
      handBalanceWindow: 8,
      seed
    });
    
    const notes = laneAssigner.assignLanes(analysisResult.onsets);
    const processedNotes = laneAssigner.postProcessNotes(notes);
    
    reportProgress(90, 'Finalizing chart...');
    
    // Create audio hash for caching
    const audioHash = await FFmpegProcessor.createAudioHash(audioPath);
    
    // Build chart
    const chart: Chart = {
      audio: {
        path: audioPath,
        sampleRate: metadata.sampleRate,
        channels: metadata.channels,
        lengthMs: metadata.duration,
        hash: audioHash
      },
      meta: {
        generatedBy: "TermBeat",
        version: "1.0.0",
        bpmEstimate: analysisResult.bpmEstimate,
        density: processedNotes.length / (metadata.duration / 1000),
        seed
      },
      notes: processedNotes
    };
    
    reportProgress(100, 'Chart generation complete!');
    
    // Send final result
    parentPort?.postMessage({
      success: true,
      chart
    } as WorkerOutput);
    
  } catch (error) {
    parentPort?.postMessage({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    } as WorkerOutput);
  }
}

// Start chart generation when worker is created
if (parentPort && workerData) {
	void generateChart(workerData as WorkerInput);
} else {
  console.error('Worker started without proper data');
  process.exit(1);
}
