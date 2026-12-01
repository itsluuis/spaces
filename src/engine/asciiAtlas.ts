import * as THREE from 'three';

export const PRINTABLE_ASCII_START = 32;
export const PRINTABLE_ASCII_END = 126;
export const PRINTABLE_ASCII_COUNT = 95;

export const ATLAS_COLS = 16;
export const ATLAS_ROWS = 6;

export const GLYPH_CELL_W = 36;
export const GLYPH_CELL_H = 64;

export interface GlyphDensityEntry {
  readonly char: string;
  readonly code: number;
  readonly density: number;
}

export interface AsciiAtlasResult {
  readonly texture: THREE.CanvasTexture;
  readonly sortedChars: string[];
  readonly cols: number;
  readonly rows: number;
  readonly glyphCount: number;
}

const DEFAULT_FONT_FAMILY =
  '"Cascadia Mono", "Consolas", "SF Mono", "DejaVu Sans Mono", "Courier New", monospace';

/** Returns all 95 printable ASCII characters (codes 32..126). */
export function getPrintableAsciiChars(): string[] {
  const chars: string[] = [];
  for (let code = PRINTABLE_ASCII_START; code <= PRINTABLE_ASCII_END; code += 1) {
    chars.push(String.fromCharCode(code));
  }
  return chars;
}

/** Sorts glyph density entries ascending by ink density, using char code as tie-breaker. */
export function sortGlyphDensities(
  entries: readonly GlyphDensityEntry[],
): GlyphDensityEntry[] {
  return [...entries].sort((a, b) => {
    if (a.density !== b.density) {
      return a.density - b.density;
    }
    return a.code - b.code;
  });
}

function measureGlyphDensity(
  ctx: CanvasRenderingContext2D,
  char: string,
  code: number,
  font: string,
): number {
  if (code === PRINTABLE_ASCII_START) {
    return 0;
  }

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, GLYPH_CELL_W, GLYPH_CELL_H);

  ctx.font = font;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, GLYPH_CELL_W * 0.5, GLYPH_CELL_H * 0.52);

  const { data } = ctx.getImageData(0, 0, GLYPH_CELL_W, GLYPH_CELL_H);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += data[i];
  }
  return sum / (GLYPH_CELL_W * GLYPH_CELL_H * 255);
}

/**
 * Generates a high-resolution GPU texture atlas containing all 95 printable ASCII
 * glyphs sorted from lightest (space) to densest by measured pixel coverage.
 */
export function createAsciiAtlas(fontFamily = DEFAULT_FONT_FAMILY): AsciiAtlasResult {
  const font = `600 44px ${fontFamily}`;

  const scratch = document.createElement('canvas');
  scratch.width = GLYPH_CELL_W;
  scratch.height = GLYPH_CELL_H;
  const scratchCtx = scratch.getContext('2d', { willReadFrequently: true });
  if (!scratchCtx) {
    throw new Error('Unable to initialize 2D context for ASCII glyph atlas.');
  }

  const rawEntries: GlyphDensityEntry[] = getPrintableAsciiChars().map((char, idx) => {
    const code = PRINTABLE_ASCII_START + idx;
    const density = measureGlyphDensity(scratchCtx, char, code, font);
    return { char, code, density };
  });

  const sorted = sortGlyphDensities(rawEntries);
  const sortedChars = sorted.map((entry) => entry.char);

  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = ATLAS_COLS * GLYPH_CELL_W;
  atlasCanvas.height = ATLAS_ROWS * GLYPH_CELL_H;
  const atlasCtx = atlasCanvas.getContext('2d');
  if (!atlasCtx) {
    throw new Error('Unable to initialize 2D context for ASCII atlas canvas.');
  }

  atlasCtx.fillStyle = '#000000';
  atlasCtx.fillRect(0, 0, atlasCanvas.width, atlasCanvas.height);

  atlasCtx.font = font;
  atlasCtx.fillStyle = '#ffffff';
  atlasCtx.textAlign = 'center';
  atlasCtx.textBaseline = 'middle';

  sorted.forEach((entry, index) => {
    if (entry.code === PRINTABLE_ASCII_START) {
      return;
    }
    const col = index % ATLAS_COLS;
    const row = Math.floor(index / ATLAS_COLS);
    const cx = col * GLYPH_CELL_W + GLYPH_CELL_W * 0.5;
    const cy = row * GLYPH_CELL_H + GLYPH_CELL_H * 0.52;
    atlasCtx.fillText(entry.char, cx, cy);
  });

  const texture = new THREE.CanvasTexture(atlasCanvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.needsUpdate = true;

  return {
    texture,
    sortedChars,
    cols: ATLAS_COLS,
    rows: ATLAS_ROWS,
    glyphCount: sorted.length,
  };
}
