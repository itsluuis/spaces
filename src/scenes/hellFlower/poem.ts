import type { PoemSpec } from '../../engine/types';
import { clamp01 } from './bloomCurves';

export interface PoemProgressSlice {
  readonly visibleText: string;
  readonly isComplete: boolean;
  readonly revealedChars: number;
  readonly totalChars: number;
}

export const LO_FATAL_POEM: PoemSpec = {
  title: 'Lo fatal',
  author: 'Rubén Darío',
  year: '1905',
  text: [
    'Dichoso el árbol, que es apenas sensitivo,',
    'y más la piedra dura porque esa ya no siente,',
    'pues no hay dolor más grande que el dolor de ser vivo,',
    'ni mayor pesadumbre que la vida consciente.',
    '',
    'Ser y no saber nada, y ser sin rumbo cierto,',
    'y el temor de haber sido y un futuro terror...',
    'Y el espanto seguro de estar mañana muerto,',
    'y sufrir por la vida y por la sombra y por',
    '',
    'lo que no conocemos y apenas sospechamos,',
    'y la carne que tienta con sus frescos racimos,',
    'y la tumba que aguarda con sus fúnebres ramos,',
    '¡y no saber adónde vamos,',
    'ni de dónde venimos!...',
  ].join('\n'),
};

/** Maps bloom progress [0..1] to the exact visible prefix of the poem. */
export function slicePoemByProgress(
  text: string,
  progress: number,
): PoemProgressSlice {
  const p = clamp01(progress);
  const totalChars = text.length;
  const revealedChars =
    p >= 0.999 ? totalChars : Math.floor(p * totalChars);

  return {
    visibleText: text.slice(0, revealedChars),
    isComplete: revealedChars === totalChars,
    revealedChars,
    totalChars,
  };
}
