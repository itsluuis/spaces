import type * as THREE from 'three';

export interface PoemSpec {
  readonly title: string;
  readonly author: string;
  readonly year: string;
  readonly text: string;
}

export interface BloomPhaseInfo {
  readonly label: string;
  readonly progress: number;
}

export interface AsciiScene {
  readonly id: string;
  readonly title: string;
  readonly autoDurationSeconds: number;
  mount(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    cameraTarget?: THREE.Vector3,
  ): void;
  update(dt: number, progress: number, elapsed: number): void;
  getPhaseLabel(progress: number): string;
  getPoem(): PoemSpec;
  dispose(): void;
}
