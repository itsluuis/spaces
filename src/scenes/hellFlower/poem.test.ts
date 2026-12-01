import { describe, expect, it } from 'vitest';
import { LO_FATAL_POEM, slicePoemByProgress } from './poem';

describe('LO_FATAL_POEM', () => {
  it('contains the verified full text of Rubén Darío "Lo fatal"', () => {
    expect(LO_FATAL_POEM.title).toBe('Lo fatal');
    expect(LO_FATAL_POEM.author).toBe('Rubén Darío');
    expect(LO_FATAL_POEM.text.startsWith('Dichoso el árbol')).toBe(true);
    expect(LO_FATAL_POEM.text.endsWith('ni de dónde venimos!...')).toBe(true);
  });

  it('returns empty string at 0%, prefix at 50%, and complete poem at 100%', () => {
    const atZero = slicePoemByProgress(LO_FATAL_POEM.text, 0);
    expect(atZero.visibleText).toBe('');
    expect(atZero.isComplete).toBe(false);

    const atHalf = slicePoemByProgress(LO_FATAL_POEM.text, 0.5);
    const expectedHalfLen = Math.floor(0.5 * LO_FATAL_POEM.text.length);
    expect(atHalf.visibleText).toBe(LO_FATAL_POEM.text.slice(0, expectedHalfLen));
    expect(atHalf.isComplete).toBe(false);

    const atFull = slicePoemByProgress(LO_FATAL_POEM.text, 1);
    expect(atFull.visibleText).toBe(LO_FATAL_POEM.text);
    expect(atFull.isComplete).toBe(true);
  });

  it('clamps values below 0 and above 1 safely', () => {
    expect(slicePoemByProgress(LO_FATAL_POEM.text, -1)).toEqual(
      slicePoemByProgress(LO_FATAL_POEM.text, 0),
    );
    expect(slicePoemByProgress(LO_FATAL_POEM.text, 2)).toEqual(
      slicePoemByProgress(LO_FATAL_POEM.text, 1),
    );
  });
});
