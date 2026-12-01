import './style.css';
import { AsciiEngine, renderWebGLFallback } from './engine/asciiEngine';
import { TimelineController } from './engine/timelineController';
import { HellFlowerScene } from './scenes/hellFlower/hellFlowerScene';
import { ControlsOverlay } from './ui/controlsOverlay';
import { PoemOverlay } from './ui/poemOverlay';

function bootstrap(): void {
  const app = document.getElementById('app');
  if (!app) {
    throw new Error('Root #app container not found.');
  }

  let engine: AsciiEngine;
  try {
    engine = new AsciiEngine(app);
  } catch {
    renderWebGLFallback(app);
    return;
  }

  const scene = new HellFlowerScene();
  engine.mountScene(scene);

  const timeline = new TimelineController(scene.autoDurationSeconds);
  const poemOverlay = new PoemOverlay(app, scene.getPoem(), scene.title);
  const controlsOverlay = new ControlsOverlay(app, {
    onTogglePlay: () => {
      timeline.togglePlay();
    },
    onScrub: (progress) => {
      timeline.setProgress(progress, true);
    },
    onRestart: () => {
      timeline.restart();
    },
    onZoomIn: () => {
      engine.zoomBy(0.88);
    },
    onZoomOut: () => {
      engine.zoomBy(1.14);
    },
  });

  const handleWheel = (event: WheelEvent) => {
    event.preventDefault();
    const lineScale = event.deltaMode === 1 ? 32 : 1;
    const normalizedDelta = event.deltaY * lineScale;

    if (event.ctrlKey || event.metaKey) {
      engine.zoomBy(normalizedDelta > 0 ? 1.09 : 0.92);
      return;
    }

    timeline.scrubByDelta(normalizedDelta * 0.00045);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    const isInputOrButton =
      target?.tagName === 'BUTTON' || target?.tagName === 'INPUT';

    if (event.code === 'Space' && !isInputOrButton) {
      event.preventDefault();
      timeline.togglePlay();
    } else if (event.key === 'r' || event.key === 'R') {
      timeline.restart();
    } else if (event.key === '+' || event.key === '=') {
      engine.zoomBy(0.88);
    } else if (event.key === '-' || event.key === '_') {
      engine.zoomBy(1.14);
    }
  };

  window.addEventListener('wheel', handleWheel, { passive: false });
  window.addEventListener('keydown', handleKeyDown);

  engine.start((dt) => {
    const progress = timeline.advance(dt);
    const state = timeline.getState();
    poemOverlay.update(progress);
    controlsOverlay.update(state, scene.getPhaseLabel(progress));
    return progress;
  });

  window.addEventListener('beforeunload', () => {
    window.removeEventListener('wheel', handleWheel);
    window.removeEventListener('keydown', handleKeyDown);
    poemOverlay.dispose();
    controlsOverlay.dispose();
    engine.dispose();
  });
}

bootstrap();
