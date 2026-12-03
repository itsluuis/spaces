export interface TimelineState {
  readonly targetProgress: number;
  readonly displayProgress: number;
  readonly isPlaying: boolean;
}

const MAX_DT = 0.05;
const SCRUB_DAMPING = 12;
const SNAP_EPSILON = 0.0005;

function clamp01(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

/**
 * Single source of truth for bloom progression, supporting both a smooth ~30s
 * automatic playback and damped manual wheel/slider scrubbing.
 */
export class TimelineController {
  private targetProgress = 0;
  private displayProgress = 0;
  private isPlaying = true;
  private readonly durationSeconds: number;

  constructor(durationSeconds = 30.0) {
    this.durationSeconds = Math.max(0.1, durationSeconds);
  }

  /** Advances the timeline by rawDt (clamped to prevent tab-switch jumps). */
  advance(rawDt: number): number {
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);

    if (this.isPlaying) {
      this.targetProgress = clamp01(
        this.targetProgress + dt / this.durationSeconds,
      );
      this.displayProgress = this.targetProgress;
      if (this.targetProgress >= 1) {
        this.isPlaying = false;
      }
      return this.displayProgress;
    }

    const diff = this.targetProgress - this.displayProgress;
    if (Math.abs(diff) < SNAP_EPSILON) {
      this.displayProgress = this.targetProgress;
    } else {
      const alpha = 1 - Math.exp(-SCRUB_DAMPING * dt);
      this.displayProgress += diff * alpha;
    }

    return this.displayProgress;
  }

  /** Adjusts target progress by a relative delta and pauses automatic playback. */
  scrubByDelta(deltaProgress: number): void {
    this.isPlaying = false;
    this.targetProgress = clamp01(this.targetProgress + deltaProgress);
  }

  /** Sets absolute progress in [0, 1], pausing automatic playback by default. */
  setProgress(value: number, pauseAuto = true): void {
    if (pauseAuto) {
      this.isPlaying = false;
    }
    this.targetProgress = clamp01(value);
  }

  /** Toggles automatic playback; restarts from 0 if already at 100%. */
  togglePlay(): boolean {
    if (!this.isPlaying && this.targetProgress >= 0.999) {
      this.restart();
      return true;
    }
    this.isPlaying = !this.isPlaying;
    return this.isPlaying;
  }

  /** Resets progress to 0 and resumes automatic playback. */
  restart(): void {
    this.targetProgress = 0;
    this.displayProgress = 0;
    this.isPlaying = true;
  }

  getState(): TimelineState {
    return {
      targetProgress: this.targetProgress,
      displayProgress: this.displayProgress,
      isPlaying: this.isPlaying,
    };
  }
}
