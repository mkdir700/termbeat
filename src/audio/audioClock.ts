/**
 * Audio clock synchronization system
 * Provides unified timing for audio playback and game logic
 */

export class AudioClock {
  private audioStartTime: number = 0;
  private gameStartTime: number = 0;
  private offsetMs: number = 0;
  private isRunning: boolean = false;
  private pausedAt: number = 0;
  private totalPausedTime: number = 0;

  /**
   * Start the audio clock
   */
  public start(): void {
    if (this.isRunning) {
      return;
    }

    const now = performance.now();
    
    if (this.pausedAt > 0) {
      // Resuming from pause
      this.totalPausedTime += now - this.pausedAt;
      this.pausedAt = 0;
    } else {
      // Starting fresh
      this.audioStartTime = now;
      this.gameStartTime = now;
      this.totalPausedTime = 0;
    }
    
    this.isRunning = true;
  }

  /**
   * Pause the audio clock
   */
  public pause(): void {
    if (!this.isRunning) {
      return;
    }

    this.pausedAt = performance.now();
    this.isRunning = false;
  }

  /**
   * Stop and reset the audio clock
   */
  public stop(): void {
    this.isRunning = false;
    this.audioStartTime = 0;
    this.gameStartTime = 0;
    this.pausedAt = 0;
    this.totalPausedTime = 0;
  }

  /**
   * Get current game time in milliseconds
   * This is the authoritative time source for the game
   */
  public getCurrentTime(): number {
    if (!this.isRunning && this.pausedAt > 0) {
      // Return time at pause
      return this.pausedAt - this.gameStartTime - this.totalPausedTime + this.offsetMs;
    }

    if (!this.isRunning) {
      return 0;
    }

    const now = performance.now();
    return now - this.gameStartTime - this.totalPausedTime + this.offsetMs;
  }

  /**
   * Get audio time (without offset)
   */
  public getAudioTime(): number {
    if (!this.isRunning && this.pausedAt > 0) {
      return this.pausedAt - this.audioStartTime - this.totalPausedTime;
    }

    if (!this.isRunning) {
      return 0;
    }

    const now = performance.now();
    return now - this.audioStartTime - this.totalPausedTime;
  }

  /**
   * Set timing offset for calibration
   */
  public setOffset(offsetMs: number): void {
    this.offsetMs = offsetMs;
  }

  /**
   * Get current offset
   */
  public getOffset(): number {
    return this.offsetMs;
  }

  /**
   * Adjust offset by delta
   */
  public adjustOffset(deltaMs: number): void {
    this.offsetMs += deltaMs;
  }

  /**
   * Check if clock is running
   */
  public getIsRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Synchronize with external audio player
   */
  public syncWithAudioPlayer(audioCurrentTime: number): void {
    if (!this.isRunning) {
      return;
    }

    const expectedAudioTime = this.getAudioTime();
    const drift = audioCurrentTime - expectedAudioTime;
    
    // If drift is significant, adjust our timing
    if (Math.abs(drift) > 50) { // 50ms threshold
      this.audioStartTime -= drift;
    }
  }

  /**
   * Get timing statistics for debugging
   */
  public getTimingStats() {
    const now = performance.now();
    return {
      isRunning: this.isRunning,
      currentTime: this.getCurrentTime(),
      audioTime: this.getAudioTime(),
      offset: this.offsetMs,
      totalPausedTime: this.totalPausedTime,
      uptime: this.isRunning ? now - this.gameStartTime : 0,
      drift: 0 // Would be calculated from audio sync
    };
  }

  /**
   * Reset timing for new song
   */
  public reset(): void {
    this.stop();
    this.offsetMs = 0;
  }
}
