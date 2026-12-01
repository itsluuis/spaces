import { describe, expect, it } from 'vitest';
import {
  getPrintableAsciiChars,
  PRINTABLE_ASCII_COUNT,
  sortGlyphDensities,
} from './asciiAtlas';

describe('asciiAtlas', () => {
  it('returns all 95 unique printable ASCII characters from space (32) to tilde (126)', () => {
    const chars = getPrintableAsciiChars();

    expect(chars).toHaveLength(PRINTABLE_ASCII_COUNT);
    expect(chars[0]).toBe(' ');
    expect(chars[chars.length - 1]).toBe('~');
    expect(new Set(chars).size).toBe(PRINTABLE_ASCII_COUNT);
  });

  it('sorts all 95 glyph entries monotonically by density with space first', () => {
    const chars = getPrintableAsciiChars();
    const entries = chars.map((char, idx) => {
      const code = 32 + idx;
      const density = code === 32 ? 0 : ((94 - idx) % 19) / 19 + 0.05;
      return { char, code, density };
    });

    const sorted = sortGlyphDensities(entries);

    expect(sorted).toHaveLength(PRINTABLE_ASCII_COUNT);
    expect(sorted[0].char).toBe(' ');
    expect(sorted[0].density).toBe(0);

    for (let i = 1; i < sorted.length; i += 1) {
      expect(sorted[i].density).toBeGreaterThanOrEqual(sorted[i - 1].density);
    }
  });
});
