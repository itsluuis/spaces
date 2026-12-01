import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createAsciiAtlas } from './asciiAtlas';
import { createAsciiShaderMaterial } from './asciiShader';
import type { AsciiScene } from './types';

export interface EngineFrameCallback {
  (dt: number, elapsed: number): number;
}

const MIN_DISTANCE = 2.8;
const MAX_DISTANCE = 12.5;

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

/**
 * Core 3D-to-ASCII rendering engine. Renders any AsciiScene to an offscreen
 * WebGLRenderTarget and converts it in real time via the 95-glyph GLSL shader.
 */
export class AsciiEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene3d: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly postScene: THREE.Scene;
  private readonly postCamera: THREE.OrthographicCamera;
  private readonly postQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly atlasTexture: THREE.CanvasTexture;
  private readonly resizeObserver: ResizeObserver;
  private readonly contextBanner: HTMLDivElement;

  private activeScene: AsciiScene | null = null;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;
  private contextLost = false;
  private disposed = false;

  private readonly onContextLostBound: (event: Event) => void;
  private readonly onContextRestoredBound: () => void;
  private readonly onWindowResizeBound: () => void;

  constructor(container: HTMLElement) {
    this.container = container;

    if (!isWebGLAvailable()) {
      throw new Error('WEBGL_UNAVAILABLE');
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.className = 'ascii-canvas';
    this.container.appendChild(this.renderer.domElement);

    this.contextBanner = document.createElement('div');
    this.contextBanner.className = 'webgl-status-banner';
    this.contextBanner.hidden = true;
    this.contextBanner.textContent =
      'Se perdió el contexto WebGL. Intentando restaurar la escena...';
    this.container.appendChild(this.contextBanner);

    this.scene3d = new THREE.Scene();
    this.scene3d.background = new THREE.Color(0x000000);

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.set(0.45, 0.85, 5.9);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    // Wheel is reserved for bloom scrubbing; zoom uses Ctrl+wheel or +/- buttons.
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.18;
    this.controls.maxPolarAngle = Math.PI - 0.18;
    this.controls.minDistance = MIN_DISTANCE;
    this.controls.maxDistance = MAX_DISTANCE;

    this.renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });

    const atlas = createAsciiAtlas();
    this.atlasTexture = atlas.texture;

    const postMaterial = createAsciiShaderMaterial(
      this.atlasTexture,
      this.renderTarget.texture,
      atlas.cols,
      atlas.rows,
      atlas.glyphCount,
    );

    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
    this.postScene.add(this.postQuad);

    this.onContextLostBound = (event: Event) => {
      event.preventDefault();
      this.contextLost = true;
      this.contextBanner.hidden = false;
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.contextBanner.hidden = true;
    };
    this.onWindowResizeBound = () => this.resize();

    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.onContextLostBound,
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
    );

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    window.addEventListener('resize', this.onWindowResizeBound);

    this.resize();
  }

  mountScene(asciiScene: AsciiScene): void {
    if (this.activeScene) {
      this.activeScene.dispose();
    }
    this.activeScene = asciiScene;
    this.activeScene.mount(this.scene3d, this.camera, this.controls.target);
    this.controls.update();
  }

  /** Scales camera distance around the orbit target within safe bounds. */
  zoomBy(factor: number): void {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const currentDist = offset.length();
    if (currentDist <= 0.0001) {
      return;
    }
    const nextDist = Math.min(
      MAX_DISTANCE,
      Math.max(MIN_DISTANCE, currentDist * factor),
    );
    offset.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  start(onFrame: EngineFrameCallback): void {
    if (this.rafId !== null || this.disposed) {
      return;
    }
    this.lastTimestamp = performance.now();

    const tick = (now: number) => {
      if (this.disposed) {
        return;
      }
      this.rafId = requestAnimationFrame(tick);

      const dt = Math.max(0, (now - this.lastTimestamp) * 0.001);
      this.lastTimestamp = now;
      this.elapsed += Math.min(dt, 0.05);

      const progress = onFrame(dt, this.elapsed);

      if (this.contextLost) {
        return;
      }

      if (this.activeScene) {
        this.activeScene.update(dt, progress, this.elapsed);
      }

      this.controls.update();
      this.postQuad.material.uniforms.uTime.value = this.elapsed;

      this.renderer.setRenderTarget(this.renderTarget);
      this.renderer.render(this.scene3d, this.camera);

      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCamera);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  resize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    const physicalWidth = Math.max(Math.floor(width * dpr), 1);
    const physicalHeight = Math.max(Math.floor(height * dpr), 1);

    this.renderTarget.setSize(physicalWidth, physicalHeight);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    const cellW = Math.max(Math.round(7.5 * dpr), 4);
    const cellH = Math.max(Math.round(13.5 * dpr), 7);

    const uniforms = this.postQuad.material.uniforms;
    (uniforms.uResolution.value as THREE.Vector2).set(
      physicalWidth,
      physicalHeight,
    );
    (uniforms.uCellSize.value as THREE.Vector2).set(cellW, cellH);
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.onWindowResizeBound);
    this.renderer.domElement.removeEventListener(
      'webglcontextlost',
      this.onContextLostBound,
    );
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
    );

    if (this.activeScene) {
      this.activeScene.dispose();
      this.activeScene = null;
    }

    this.controls.dispose();
    this.postQuad.geometry.dispose();
    this.postQuad.material.dispose();
    this.atlasTexture.dispose();
    this.renderTarget.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.contextBanner.remove();
  }
}

export function renderWebGLFallback(container: HTMLElement): void {
  const fallback = document.createElement('div');
  fallback.className = 'webgl-fallback';
  fallback.innerHTML = `
    <h1>WebGL no disponible</h1>
    <p>Este escenario 3D en arte ASCII requiere soporte de WebGL en tu navegador de escritorio.</p>
  `;
  container.appendChild(fallback);
}
