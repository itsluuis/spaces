import type { PoemSpec } from '../engine/types';
import { slicePoemByProgress } from '../scenes/hellFlower/poem';

/**
 * Renders the death poem progressively in sync with bloom progress without
 * causing vertical layout shifts or blocking 3D canvas drag interactions.
 */
export class PoemOverlay {
  private readonly root: HTMLElement;
  private readonly livePre: HTMLPreElement;
  private readonly textNode: Text;
  private readonly cursorSpan: HTMLSpanElement;
  private readonly authorFooter: HTMLElement;
  private readonly poem: PoemSpec;

  private lastRevealedChars = -1;
  private lastIsComplete = false;
  private lastCursorVisible = false;

  constructor(container: HTMLElement, poem: PoemSpec, sceneTitle: string) {
    this.poem = poem;

    this.root = document.createElement('aside');
    this.root.className = 'poem-overlay';
    this.root.setAttribute('aria-live', 'polite');

    const tag = document.createElement('div');
    tag.className = 'scene-tag';
    tag.textContent = `ESCENARIO 01 · ${sceneTitle.toUpperCase()}`;

    const stage = document.createElement('div');
    stage.className = 'poem-stage';

    const ghostPre = document.createElement('pre');
    ghostPre.className = 'poem-ghost';
    ghostPre.setAttribute('aria-hidden', 'true');
    ghostPre.textContent = poem.text;

    this.livePre = document.createElement('pre');
    this.livePre.className = 'poem-live';
    this.livePre.dataset.testid = 'poem-text';

    this.textNode = document.createTextNode('');
    this.cursorSpan = document.createElement('span');
    this.cursorSpan.className = 'poem-cursor';
    this.cursorSpan.textContent = '█';
    this.cursorSpan.hidden = true;

    this.livePre.append(this.textNode, this.cursorSpan);
    stage.append(ghostPre, this.livePre);

    this.authorFooter = document.createElement('footer');
    this.authorFooter.className = 'poem-author';
    this.authorFooter.dataset.testid = 'poem-author';
    this.authorFooter.textContent = `— ${poem.author}, «${poem.title}» (${poem.year})`;

    this.root.append(tag, stage, this.authorFooter);
    container.appendChild(this.root);
  }

  update(progress: number): void {
    const slice = slicePoemByProgress(this.poem.text, progress);
    const cursorVisible = progress > 0.002 && !slice.isComplete;

    if (slice.revealedChars !== this.lastRevealedChars) {
      this.textNode.data = slice.visibleText;
      this.lastRevealedChars = slice.revealedChars;
    }

    if (cursorVisible !== this.lastCursorVisible) {
      this.cursorSpan.hidden = !cursorVisible;
      this.lastCursorVisible = cursorVisible;
    }

    if (slice.isComplete !== this.lastIsComplete) {
      this.authorFooter.classList.toggle('is-visible', slice.isComplete);
      this.lastIsComplete = slice.isComplete;
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
