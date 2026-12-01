import { describe, expect, it } from 'vitest';
import { TimelineController } from './timelineController';

describe('TimelineController', () => {
  it('advances smoothly over 10 seconds and stops playing at 100%', () => {
    const timeline = new TimelineController(10);

    for (let i = 0; i < 100; i += 1) {
      timeline.advance(0.05);
    }
    expect(timeline.getState().displayProgress).toBeCloseTo(0.5, 5);
    expect(timeline.getState().isPlaying).toBe(true);

    for (let i = 0; i < 100; i += 1) {
      timeline.advance(0.05);
    }
    expect(timeline.getState().displayProgress).toBe(1);
    expect(timeline.getState().isPlaying).toBe(false);
  });

  it('clamps large dt spikes (e.g. tab switching) to MAX_DT = 0.05s', () => {
    const timeline = new TimelineController(10);
    const progress = timeline.advance(5.0);

    expect(progress).toBeCloseTo(0.005, 6);
  });

  it('pauses auto-play and clamps [0, 1] when scrubbed manually', () => {
    const timeline = new TimelineController(10);

    timeline.scrubByDelta(0.4);
    expect(timeline.getState().isPlaying).toBe(false);
    expect(timeline.getState().targetProgress).toBeCloseTo(0.4, 5);

    timeline.scrubByDelta(1.5);
    expect(timeline.getState().targetProgress).toBe(1);

    timeline.scrubByDelta(-2.0);
    expect(timeline.getState().targetProgress).toBe(0);
  });

  it('resets progress to 0 and resumes playing on restart()', () => {
    const timeline = new TimelineController(10);
    timeline.setProgress(0.75, true);
    expect(timeline.getState().isPlaying).toBe(false);

    timeline.restart();
    expect(timeline.getState().targetProgress).toBe(0);
    expect(timeline.getState().displayProgress).toBe(0);
    expect(timeline.getState().isPlaying).toBe(true);
  });
});
