import { describe, expect, it } from 'vitest';
import { computeBloomState, getBloomPhaseLabel } from './bloomCurves';

describe('bloomCurves (Lycoris radiata)', () => {
  it('shows embryonic stalk and closed vertical bud cluster at 0% progress', () => {
    const state = computeBloomState(0);

    expect(state.stemGrow).toBeGreaterThan(0.15);
    expect(state.stemGrow).toBeLessThan(0.25);
    expect(state.spathePeel).toBe(0);
    expect(state.floretSpread).toBe(0);
    expect(state.tepalCurl).toBe(0);
    expect(state.stamenUnfurl).toBe(0);
    expect(state.radiance).toBeLessThan(0.25);
  });

  it('reaches full spider-lily bloom across all stages at 100% progress', () => {
    const state = computeBloomState(1);

    expect(state.stemGrow).toBe(1);
    expect(state.spathePeel).toBe(1);
    expect(state.floretSpread).toBe(1);
    expect(state.tepalCurl).toBe(1);
    expect(state.stamenUnfurl).toBe(1);
    expect(state.radiance).toBe(1);
  });

  it('clamps out-of-range progress values safely', () => {
    expect(computeBloomState(-0.5)).toEqual(computeBloomState(0));
    expect(computeBloomState(1.8)).toEqual(computeBloomState(1));
  });

  it('sequences stalk -> umbel spread -> tepal curl -> stamen unfurl cleanly', () => {
    const at25 = computeBloomState(0.25);
    expect(at25.stemGrow).toBe(1);
    expect(at25.floretSpread).toBeGreaterThan(0);
    expect(at25.tepalCurl).toBe(0);
    expect(at25.stamenUnfurl).toBe(0);

    const at45 = computeBloomState(0.45);
    expect(at45.floretSpread).toBeGreaterThan(at45.tepalCurl);
    expect(at45.tepalCurl).toBeGreaterThan(at45.stamenUnfurl);

    const at75 = computeBloomState(0.75);
    expect(at75.floretSpread).toBe(1);
    expect(at75.tepalCurl).toBeGreaterThan(at75.stamenUnfurl);
    expect(at75.stamenUnfurl).toBeGreaterThan(0);
  });

  it('returns the expected Spanish phase labels across the 30s bloom cycle', () => {
    expect(getBloomPhaseLabel(0.1)).toBe('Brote');
    expect(getBloomPhaseLabel(0.35)).toBe('Despertar');
    expect(getBloomPhaseLabel(0.7)).toBe('Eclosión');
    expect(getBloomPhaseLabel(0.95)).toBe('Plenitud');
  });

  it('progresses monotonically across 30s timeline checkpoints (35%, 70%, 100%)', () => {
    const p35 = computeBloomState(0.35);
    const p70 = computeBloomState(0.7);
    const p100 = computeBloomState(1.0);

    expect(p35.spathePeel).toBeGreaterThan(0);
    expect(p70.tepalCurl).toBeGreaterThan(p35.tepalCurl);
    expect(p70.stamenUnfurl).toBeGreaterThan(0);
    expect(p100.stamenUnfurl).toBe(1);
    expect(p100.radiance).toBe(1);
  });
});
