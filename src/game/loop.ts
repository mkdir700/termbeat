/**
 * Game loop system for TermBeat
 * Handles timing, note updates, and frame-based logic
 */

import { EventEmitter } from 'events';
import { TIMING } from './constants';
import { AudioClock } from '../audio/audioClock';

export interface GameLoopState {
  isRunning: boolean;
  currentTime: number;
  frameCount: number;
  fps: number;
  deltaTime: number;
}

export class GameLoop extends EventEmitter {
  private isRunning: boolean = false;
  private frameCount: number = 0;
  private lastFrameTime: number = 0;
  private fpsCounter: number = 0;
  private fpsLastTime: number = 0;
  private currentFPS: number = 0;
	  private animationFrame: ReturnType<typeof setTimeout> | null = null;
  private audioClock: AudioClock;

  constructor(audioClock: AudioClock) {
    super();
    this.audioClock = audioClock;
  }

  /**
   * Start the game loop
   */
  public start(): void {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;
    this.lastFrameTime = performance.now();
    this.fpsLastTime = this.lastFrameTime;
    this.frameCount = 0;
    this.fpsCounter = 0;

    this.emit('start');
    this.scheduleNextFrame();
  }

  /**
   * Stop the game loop
   */
  public stop(): void {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    
    if (this.animationFrame) {
      clearTimeout(this.animationFrame);
      this.animationFrame = null;
    }

    this.emit('stop');
  }

  /**
   * Pause the game loop
   */
  public pause(): void {
    if (!this.isRunning) {
      return;
    }

    this.stop();
    this.emit('pause');
  }

  /**
   * Resume the game loop
   */
  public resume(): void {
    if (this.isRunning) {
      return;
    }

    this.start();
    this.emit('resume');
  }

  /**
   * Schedule next frame
   */
  private scheduleNextFrame(): void {
    if (!this.isRunning) {
      return;
    }

    this.animationFrame = setTimeout(() => {
      this.tick();
    }, TIMING.FRAME_TIME_MS);
  }

  /**
   * Main game loop tick
   */
  private tick(): void {
    if (!this.isRunning) {
      return;
    }

    const now = performance.now();
    const deltaTime = now - this.lastFrameTime;
    
    // Skip frame if delta is too large (lag spike)
    if (deltaTime > TIMING.FRAME_TIME_MS * TIMING.MAX_FRAME_SKIP) {
      this.lastFrameTime = now;
      this.scheduleNextFrame();
      return;
    }

    // Update frame counters
    this.frameCount++;
    this.fpsCounter++;
    
    // Calculate FPS every second
    if (now - this.fpsLastTime >= 1000) {
      this.currentFPS = this.fpsCounter;
      this.fpsCounter = 0;
      this.fpsLastTime = now;
    }

    // Get current game time from audio clock
    const currentTime = this.audioClock.getCurrentTime();

    // Create loop state
    const loopState: GameLoopState = {
      isRunning: this.isRunning,
      currentTime,
      frameCount: this.frameCount,
      fps: this.currentFPS,
      deltaTime
    };

    // Emit update event
    this.emit('update', loopState);

    // Update last frame time
    this.lastFrameTime = now;

    // Schedule next frame
    this.scheduleNextFrame();
  }

  /**
   * Get current loop state
   */
  public getState(): GameLoopState {
    return {
      isRunning: this.isRunning,
      currentTime: this.audioClock.getCurrentTime(),
      frameCount: this.frameCount,
      fps: this.currentFPS,
      deltaTime: 0
    };
  }

  /**
   * Get current FPS
   */
  public getFPS(): number {
    return this.currentFPS;
  }

  /**
   * Check if loop is running
   */
  public getIsRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Reset loop counters
   */
  public reset(): void {
    this.frameCount = 0;
    this.fpsCounter = 0;
    this.currentFPS = 0;
    this.lastFrameTime = performance.now();
    this.fpsLastTime = this.lastFrameTime;
  }
}
