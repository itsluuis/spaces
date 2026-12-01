export interface BloomState {
  readonly stemGrow: number;
  readonly spathePeel: number;
  readonly floretSpread: number;
  readonly tepalCurl: number;
  readonly stamenUnfurl: number;
  readonly radiance: number;
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) {
    return x < edge0 ? 0 : 1;
  }
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutQuart(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2;
}

/**
 * Computes normalized animation drivers for Lycoris radiata (Red Spider Lily):
 * smooth stalk elongation -> papery spathe peeling -> radial umbel spread ->
 * ruffled tepal reflex curl -> long sweeping upturned stamens.
 */
export function computeBloomState(progress: number): BloomState {
  const p = clamp01(progress);

  return {
    stemGrow: 0.18 + 0.82 * easeOutCubic(smoothstep(0.0, 0.24, p)),
    spathePeel: easeInOutQuart(smoothstep(0.16, 0.44, p)),
    floretSpread: easeInOutQuart(smoothstep(0.2, 0.56, p)),
    tepalCurl: easeOutCubic(smoothstep(0.34, 0.8, p)),
    stamenUnfurl: easeOutCubic(smoothstep(0.44, 0.96, p)),
    radiance: 0.18 + 0.82 * easeInOutQuart(smoothstep(0.2, 0.96, p)),
  };
}

export function getBloomPhaseLabel(progress: number): string {
  const p = clamp01(progress);
  if (p < 0.22) {
    return 'Brote';
  }
  if (p < 0.5) {
    return 'Despertar';
  }
  if (p < 0.85) {
    return 'Eclosión';
  }
  return 'Plenitud';
}
