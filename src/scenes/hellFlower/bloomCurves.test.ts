import { describe, expect, it } from 'vitest';
import { computeBloomState, getBloomPhaseLabel } from './bloomCurves';

describe('bloomCurves', () => {
  it('shows embryonic stem and closed bud at 0% progress', () => {
    const state = computeBloomState(0);

    expect(state.stemGrow).toBeGreaterThan(0);
    expect(state.stemGrow).toBeLessThan(0.2);
    expect(state.outerPetalOpen).toBe(0);
    expect(state.midPetalOpen).toBe(0);
    expect(state.innerPetalOpen).toBe(0);
    expect(state.coreGlow).toBeLessThan(0.1);
  });

  it('reaches full bloom across all layers at 100% progress', () => {
    const state = computeBloomState(1);

    expect(state.stemGrow).toBe(1);
    expect(state.thornReveal).toBe(1);
    expect(state.sepalOpen).toBe(1);
    expect(state.outerPetalOpen).toBe(1);
    expect(state.midPetalOpen).toBe(1);
    expect(state.innerPetalOpen).toBe(1);
    expect(state.stamenSpread).toBe(1);
    expect(state.coreGlow).toBe(1);
  });

  it('clamps out-of-range progress values safely', () => {
    expect(computeBloomState(-0.5)).toEqual(computeBloomState(0));
    expect(computeBloomState(1.8)).toEqual(computeBloomState(1));
  });

  it('opens outer petals before mid petals and mid petals before inner petals', () => {
    const at35 = computeBloomState(0.35);
    expect(at35.outerPetalOpen).toBeGreaterThan(0);
    expect(at35.midPetalOpen).toBe(0);
    expect(at35.innerPetalOpen).toBe(0);

    const at55 = computeBloomState(0.55);
    expect(at55.outerPetalOpen).toBeGreaterThan(at55.midPetalOpen);
    expect(at55.midPetalOpen).toBeGreaterThan(0);
    expect(at55.innerPetalOpen).toBe(0);

    const at75 = computeBloomState(0.75);
    expect(at75.outerPetalOpen).toBe(1);
    expect(at75.midPetalOpen).toBeGreaterThan(at75.innerPetalOpen);
    expect(at75.innerPetalOpen).toBeGreaterThan(0);
  });

  it('returns the expected Spanish phase labels across the bloom cycle', () => {
    expect(getBloomPhaseLabel(0.1)).toBe('Brote');
    expect(getBloomPhaseLabel(0.35)).toBe('Despertar');
    expect(getBloomPhaseLabel(0.7)).toBe('Eclosión');
    expect(getBloomPhaseLabel(0.95)).toBe('Plenitud');
  });
});
