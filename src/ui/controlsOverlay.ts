import type { TimelineState } from '../engine/timelineController';

export interface ControlsCallbacks {
  readonly onTogglePlay: () => void;
  readonly onScrub: (progress: number) => void;
  readonly onRestart: () => void;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
}

/**
 * Minimal dark-terminal HUD for controlling bloom playback, progress scrubbing,
 * reset, and secondary camera zoom without obstructing the 3D ASCII canvas.
 */
export class ControlsOverlay {
  private readonly root: HTMLElement;
  private readonly playBtn: HTMLButtonElement;
  private readonly phaseLabel: HTMLSpanElement;
  private readonly slider: HTMLInputElement;
  private readonly percentLabel: HTMLSpanElement;
  private readonly restartBtn: HTMLButtonElement;
  private readonly zoomOutBtn: HTMLButtonElement;
  private readonly zoomInBtn: HTMLButtonElement;

  private lastPlaying: boolean | null = null;
  private lastPhase = '';
  private lastPercent = -1;
  private isSliderDragging = false;

  constructor(container: HTMLElement, callbacks: ControlsCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'controls-hud';

    const bar = document.createElement('div');
    bar.className = 'controls-bar';

    this.playBtn = document.createElement('button');
    this.playBtn.type = 'button';
    this.playBtn.className = 'hud-btn hud-btn-primary';
    this.playBtn.dataset.testid = 'btn-toggle-play';
    this.playBtn.textContent = 'Pausar';
    this.playBtn.addEventListener('click', callbacks.onTogglePlay);

    this.phaseLabel = document.createElement('span');
    this.phaseLabel.className = 'hud-phase';
    this.phaseLabel.dataset.testid = 'phase-label';
    this.phaseLabel.textContent = 'Brote';

    this.slider = document.createElement('input');
    this.slider.type = 'range';
    this.slider.min = '0';
    this.slider.max = '1000';
    this.slider.step = '1';
    this.slider.value = '0';
    this.slider.className = 'hud-slider';
    this.slider.dataset.testid = 'bloom-slider';
    this.slider.setAttribute('aria-label', 'Progreso de floración');

    this.slider.addEventListener('pointerdown', () => {
      this.isSliderDragging = true;
    });
    this.slider.addEventListener('pointerup', () => {
      this.isSliderDragging = false;
    });
    this.slider.addEventListener('input', () => {
      const value = Number(this.slider.value) / 1000;
      callbacks.onScrub(value);
    });

    this.percentLabel = document.createElement('span');
    this.percentLabel.className = 'hud-percent';
    this.percentLabel.dataset.testid = 'bloom-percent';
    this.percentLabel.textContent = '0%';

    this.restartBtn = document.createElement('button');
    this.restartBtn.type = 'button';
    this.restartBtn.className = 'hud-btn';
    this.restartBtn.dataset.testid = 'btn-restart';
    this.restartBtn.textContent = 'Reiniciar';
    this.restartBtn.addEventListener('click', callbacks.onRestart);

    const zoomGroup = document.createElement('div');
    zoomGroup.className = 'hud-zoom-group';

    this.zoomOutBtn = document.createElement('button');
    this.zoomOutBtn.type = 'button';
    this.zoomOutBtn.className = 'hud-btn hud-btn-icon';
    this.zoomOutBtn.dataset.testid = 'btn-zoom-out';
    this.zoomOutBtn.setAttribute('aria-label', 'Alejar cámara');
    this.zoomOutBtn.textContent = '−';
    this.zoomOutBtn.addEventListener('click', callbacks.onZoomOut);

    this.zoomInBtn = document.createElement('button');
    this.zoomInBtn.type = 'button';
    this.zoomInBtn.className = 'hud-btn hud-btn-icon';
    this.zoomInBtn.dataset.testid = 'btn-zoom-in';
    this.zoomInBtn.setAttribute('aria-label', 'Acercar cámara');
    this.zoomInBtn.textContent = '+';
    this.zoomInBtn.addEventListener('click', callbacks.onZoomIn);

    zoomGroup.append(this.zoomOutBtn, this.zoomInBtn);

    bar.append(
      this.playBtn,
      this.phaseLabel,
      this.slider,
      this.percentLabel,
      this.restartBtn,
      zoomGroup,
    );

    const legend = document.createElement('div');
    legend.className = 'controls-legend';
    legend.textContent =
      'Arrastra para orbitar 3D · Rueda para florecer · Ctrl + rueda para zoom · Espacio pausar';

    this.root.append(bar, legend);
    container.appendChild(this.root);
  }

  update(state: TimelineState, phase: string): void {
    if (state.isPlaying !== this.lastPlaying) {
      this.playBtn.textContent = state.isPlaying ? 'Pausar' : 'Reproducir';
      this.lastPlaying = state.isPlaying;
    }

    if (phase !== this.lastPhase) {
      this.phaseLabel.textContent = phase;
      this.lastPhase = phase;
    }

    if (!this.isSliderDragging) {
      const sliderVal = String(Math.round(state.displayProgress * 1000));
      if (this.slider.value !== sliderVal) {
        this.slider.value = sliderVal;
      }
    }

    const percent = Math.round(state.displayProgress * 100);
    if (percent !== this.lastPercent) {
      this.percentLabel.textContent = `${percent}%`;
      this.lastPercent = percent;
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
