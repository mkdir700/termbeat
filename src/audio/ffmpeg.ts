/**
 * FFmpeg wrapper for audio processing and metadata extraction
 */

import * as ffmpeg from 'fluent-ffmpeg';
import { promises as fs } from 'fs';
import type { AudioMetadata } from '../game/types';

export interface PCMData {
  buffer: Buffer;
  sampleRate: number;
  channels: number;
  lengthMs: number;
}

export class FFmpegProcessor {
  /**
   * Extract metadata from audio file
   */
  public static async getMetadata(filePath: string): Promise<AudioMetadata> {
    return new Promise((resolve, reject) => {
      ffmpeg.default.ffprobe(filePath, (err, metadata) => {
        if (err) {
          reject(new Error(`Failed to probe audio file: ${err.message}`));
          return;
        }

        const audioStream = metadata.streams.find((s) => s.codec_type === 'audio');
        if (!audioStream) {
          reject(new Error('No audio stream found in file'));
          return;
        }

	        const duration = parseFloat(String(metadata.format.duration ?? '0')) * 1000; // Convert to ms
	        const sampleRate = parseInt(String(audioStream.sample_rate ?? '44100'));
	        const channels = audioStream.channels ?? 2;
	        const bitrate = parseInt(String(metadata.format.bit_rate ?? '0'));

        resolve({
          path: filePath,
          duration,
          sampleRate,
          channels,
          bitrate,
          format: metadata.format.format_name
        });
      });
    });
  }

  /**
   * Decode audio file to PCM format
   */
  public static async decodeToPCM(
    filePath: string, 
    targetSampleRate: number = 44100,
    targetChannels: number = 2
  ): Promise<PCMData> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      
      const command = ffmpeg.default(filePath)
        .audioFrequency(targetSampleRate)
        .audioChannels(targetChannels)
        .format('s16le') // 16-bit little-endian PCM
        .on('error', (err: Error) => {
          reject(new Error(`FFmpeg error: ${err.message}`));
        })
        .on('end', () => {
          const buffer = Buffer.concat(chunks);
          const bytesPerSample = 2; // 16-bit = 2 bytes
          const totalSamples = buffer.length / (bytesPerSample * targetChannels);
          const lengthMs = (totalSamples / targetSampleRate) * 1000;

          resolve({
            buffer,
            sampleRate: targetSampleRate,
            channels: targetChannels,
            lengthMs
          });
        });

      // Capture PCM data
      const stream = command.pipe();
      stream.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });
    });
  }

  /**
   * Extract audio samples for analysis (mono, normalized)
   */
  public static async extractSamplesForAnalysis(
    filePath: string,
    sampleRate: number = 22050 // Lower sample rate for analysis
  ): Promise<Float32Array> {
    const pcmData = await this.decodeToPCM(filePath, sampleRate, 1); // Mono
    
    // Convert 16-bit PCM to normalized float32 array
    const samples = new Float32Array(pcmData.buffer.length / 2);
    for (let i = 0; i < samples.length; i++) {
      // Read 16-bit little-endian signed integer
      const sample = pcmData.buffer.readInt16LE(i * 2);
      // Normalize to [-1, 1]
      samples[i] = sample / 32768.0;
    }
    
    return samples;
  }

  /**
   * Check if ffmpeg is available
   */
  public static async checkFFmpegAvailable(): Promise<boolean> {
    try {
      // Try to create a simple ffmpeg command to test availability
	      ffmpeg.default();
	      return true;
	    } catch {
	      return false;
	    }
	  }

  /**
   * Get supported audio formats
   */
  public static async getSupportedFormats(): Promise<string[]> {
    // Return common audio formats that ffmpeg typically supports
    return ['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac'];
  }

  /**
   * Create a hash for audio file (for caching)
   */
  public static async createAudioHash(filePath: string): Promise<string> {
    const crypto = await import('crypto');
    const stats = await fs.stat(filePath);
    
    // Create hash from file path, size, and modification time
    const hash = crypto.createHash('md5');
    hash.update(filePath);
    hash.update(stats.size.toString());
    hash.update(stats.mtime.toISOString());
    
    return hash.digest('hex');
  }
}
