export interface BloomState {
  readonly stemGrow: number;
  readonly thornReveal: number;
  readonly sepalOpen: number;
  readonly outerPetalOpen: number;
  readonly midPetalOpen: number;
  readonly innerPetalOpen: number;
  readonly stamenSpread: number;
  readonly coreGlow: number;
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

/** Computes normalized animation drivers for each anatomical part of the flower. */
export function computeBloomState(progress: number): BloomState {
  const p = clamp01(progress);

  return {
    stemGrow: 0.14 + 0.86 * easeOutCubic(smoothstep(0.0, 0.26, p)),
    thornReveal: smoothstep(0.05, 0.3, p),
    sepalOpen: easeInOutQuart(smoothstep(0.18, 0.48, p)),
    outerPetalOpen: easeOutCubic(smoothstep(0.24, 0.58, p)),
    midPetalOpen: easeOutCubic(smoothstep(0.42, 0.78, p)),
    innerPetalOpen: easeOutCubic(smoothstep(0.58, 0.92, p)),
    stamenSpread: easeOutCubic(smoothstep(0.64, 0.96, p)),
    coreGlow: 0.06 + 0.94 * easeInOutQuart(smoothstep(0.22, 0.98, p)),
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
