import * as THREE from 'three';
import type { AsciiScene, PoemSpec } from '../../engine/types';
import { computeBloomState, getBloomPhaseLabel, smoothstep } from './bloomCurves';
import {
  createCorePistilGeometry,
  createPetalGeometry,
  createSepalGeometry,
  createStamenFilamentGeometry,
  createStemCurve,
  createTaperedStemGeometry,
  createThornGeometry,
} from './flowerGeometry';
import { LO_FATAL_POEM } from './poem';

interface ThornEntry {
  readonly mesh: THREE.Mesh;
  readonly t: number;
}

interface AnimatedPetal {
  readonly mesh: THREE.Mesh;
  readonly stagger: number;
}

const GOLDEN_ANGLE = 2.399963229728653;
const STEM_TUBULAR_SEGMENTS = 64;
const STEM_RADIAL_SEGMENTS = 12;

export class HellFlowerScene implements AsciiScene {
  readonly id = 'hell-flower';
  readonly title = 'La Flor del Infierno';
  readonly autoDurationSeconds = 10.0;

  private rootGroup: THREE.Group | null = null;
  private headGroup: THREE.Group | null = null;
  private stemCurve: THREE.CatmullRomCurve3 | null = null;
  private stemGeometry: THREE.BufferGeometry | null = null;
  private thorns: ThornEntry[] = [];
  private sepals: THREE.Mesh[] = [];
  private outerPetals: AnimatedPetal[] = [];
  private midPetals: AnimatedPetal[] = [];
  private innerPetals: AnimatedPetal[] = [];
  private stamens: THREE.Group[] = [];
  private coreMaterial: THREE.MeshStandardMaterial | null = null;
  private innerPetalMaterial: THREE.MeshStandardMaterial | null = null;
  private coreLight: THREE.PointLight | null = null;
  private sceneRef: THREE.Scene | null = null;

  private readonly geometriesToDispose: THREE.BufferGeometry[] = [];
  private readonly materialsToDispose: THREE.Material[] = [];

  mount(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    cameraTarget?: THREE.Vector3,
  ): void {
    this.sceneRef = scene;

    // Frame the flower well to the right of the poem panel with balanced stem & chalice visibility.
    camera.position.set(0.35, 1.35, 6.45);
    if (cameraTarget) {
      cameraTarget.set(-0.92, -0.45, 0);
    } else {
      camera.lookAt(-0.92, -0.45, 0);
    }

    const root = new THREE.Group();
    this.rootGroup = root;
    scene.add(root);

    // 1. Sinuous thorny stem
    const curve = createStemCurve();
    this.stemCurve = curve;
    const stemGeo = createTaperedStemGeometry(
      curve,
      STEM_TUBULAR_SEGMENTS,
      STEM_RADIAL_SEGMENTS,
    );
    this.stemGeometry = stemGeo;
    this.geometriesToDispose.push(stemGeo);

    const stemMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.12,
      emissive: new THREE.Color('#2e0609'),
      emissiveIntensity: 0.45,
    });
    this.materialsToDispose.push(stemMat);

    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    root.add(stemMesh);

    // 2. Thorns distributed spirally along the stem
    const thornGeo = createThornGeometry();
    const thornMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.18,
      emissive: new THREE.Color('#4d0b10'),
      emissiveIntensity: 0.55,
    });
    this.geometriesToDispose.push(thornGeo);
    this.materialsToDispose.push(thornMat);

    const thornCount = 16;
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < thornCount; i += 1) {
      const t = 0.14 + (i / (thornCount - 1)) * 0.74;
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const angle = i * GOLDEN_ANGLE;

      const basisQuat = new THREE.Quaternion().setFromUnitVectors(up, tangent);
      const radialDir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle))
        .applyQuaternion(basisQuat)
        .normalize();

      const stemRadius = 0.125 * (1 - 0.46 * t) * 0.85;
      const thornMesh = new THREE.Mesh(thornGeo, thornMat);
      thornMesh.position.copy(point).addScaledVector(radialDir, stemRadius);

      const orientTarget = thornMesh.position
        .clone()
        .add(radialDir)
        .addScaledVector(tangent, 0.25);
      thornMesh.lookAt(orientTarget);
      thornMesh.scale.setScalar(0);

      root.add(thornMesh);
      this.thorns.push({ mesh: thornMesh, t });
    }

    // 3. Flower head group (receptacle, sepals, 3 petal tiers, stamens, incandescent core)
    const head = new THREE.Group();
    this.headGroup = head;
    root.add(head);

    const receptacleGeo = new THREE.SphereGeometry(0.18, 16, 12);
    receptacleGeo.scale(1.15, 0.68, 1.15);
    const receptacleMat = new THREE.MeshStandardMaterial({
      color: 0x3b080e,
      roughness: 0.65,
      metalness: 0.12,
    });
    this.geometriesToDispose.push(receptacleGeo);
    this.materialsToDispose.push(receptacleMat);
    const receptacle = new THREE.Mesh(receptacleGeo, receptacleMat);
    receptacle.position.y = -0.02;
    head.add(receptacle);

    // Sepals (calyx)
    const sepalGeo = createSepalGeometry();
    const sepalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.65,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    this.geometriesToDispose.push(sepalGeo);
    this.materialsToDispose.push(sepalMat);

    const sepalCount = 6;
    for (let i = 0; i < sepalCount; i += 1) {
      const holder = new THREE.Group();
      holder.rotation.y = (i / sepalCount) * Math.PI * 2 + 0.2;
      const sepal = new THREE.Mesh(sepalGeo, sepalMat);
      sepal.position.set(0, 0.0, 0.14);
      holder.add(sepal);
      head.add(holder);
      this.sepals.push(sepal);
    }

    // Outer petals (5)
    const outerGeo = createPetalGeometry({
      length: 1.55,
      maxWidth: 0.72,
      cupDepth: 0.24,
      arch: 0.08,
      tipCurl: 0.26,
      baseColor: new THREE.Color('#3a060c'),
      tipColor: new THREE.Color('#bd1a22'),
      rimColor: new THREE.Color('#f03e22'),
    });
    const outerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.54,
      metalness: 0.08,
      emissive: new THREE.Color('#290407'),
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide,
    });
    this.geometriesToDispose.push(outerGeo);
    this.materialsToDispose.push(outerMat);

    const outerCount = 5;
    for (let i = 0; i < outerCount; i += 1) {
      const holder = new THREE.Group();
      holder.rotation.y = (i / outerCount) * Math.PI * 2;
      const petal = new THREE.Mesh(outerGeo, outerMat);
      petal.position.set(0, 0.04, 0.16);
      holder.add(petal);
      head.add(holder);
      this.outerPetals.push({ mesh: petal, stagger: (i % 3) * 0.04 });
    }

    // Middle petals (7)
    const midGeo = createPetalGeometry({
      length: 1.32,
      maxWidth: 0.6,
      cupDepth: 0.21,
      arch: 0.07,
      tipCurl: 0.22,
      baseColor: new THREE.Color('#7a0c12'),
      tipColor: new THREE.Color('#eb4d16'),
      rimColor: new THREE.Color('#ff8826'),
    });
    const midMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.46,
      metalness: 0.06,
      emissive: new THREE.Color('#4d0b08'),
      emissiveIntensity: 0.26,
      side: THREE.DoubleSide,
    });
    this.geometriesToDispose.push(midGeo);
    this.materialsToDispose.push(midMat);

    const midCount = 7;
    for (let i = 0; i < midCount; i += 1) {
      const holder = new THREE.Group();
      holder.rotation.y = i * GOLDEN_ANGLE + 0.45;
      const petal = new THREE.Mesh(midGeo, midMat);
      petal.position.set(0, 0.07, 0.13);
      holder.add(petal);
      head.add(holder);
      this.midPetals.push({ mesh: petal, stagger: (i % 4) * 0.035 });
    }

    // Inner crown petals (8)
    const innerGeo = createPetalGeometry({
      length: 1.04,
      maxWidth: 0.46,
      cupDepth: 0.16,
      arch: 0.05,
      tipCurl: 0.16,
      baseColor: new THREE.Color('#bd2310'),
      tipColor: new THREE.Color('#ffb938'),
      rimColor: new THREE.Color('#ffe885'),
    });
    const innerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.05,
      emissive: new THREE.Color('#a62608'),
      emissiveIntensity: 0.2,
      side: THREE.DoubleSide,
    });
    this.innerPetalMaterial = innerMat;
    this.geometriesToDispose.push(innerGeo);
    this.materialsToDispose.push(innerMat);

    const innerCount = 8;
    for (let i = 0; i < innerCount; i += 1) {
      const holder = new THREE.Group();
      holder.rotation.y = i * GOLDEN_ANGLE + 1.1;
      const petal = new THREE.Mesh(innerGeo, innerMat);
      petal.position.set(0, 0.1, 0.1);
      holder.add(petal);
      head.add(holder);
      this.innerPetals.push({ mesh: petal, stagger: (i % 3) * 0.04 });
    }

    // Incandescent core pistil
    const pistilGeo = createCorePistilGeometry();
    const pistilMat = new THREE.MeshStandardMaterial({
      color: 0xffd269,
      emissive: 0xff9224,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.05,
    });
    this.coreMaterial = pistilMat;
    this.geometriesToDispose.push(pistilGeo);
    this.materialsToDispose.push(pistilMat);
    const pistil = new THREE.Mesh(pistilGeo, pistilMat);
    pistil.position.y = 0.08;
    head.add(pistil);

    // Radiant stamens
    const filamentGeo = createStamenFilamentGeometry();
    const antherGeo = new THREE.SphereGeometry(0.036, 8, 8);
    this.geometriesToDispose.push(filamentGeo, antherGeo);

    const stamenCount = 12;
    for (let i = 0; i < stamenCount; i += 1) {
      const holder = new THREE.Group();
      holder.rotation.y = (i / stamenCount) * Math.PI * 2 + 0.15;

      const stamenBranch = new THREE.Group();
      stamenBranch.position.set(0, 0.14, 0.08);

      const filament = new THREE.Mesh(filamentGeo, pistilMat);
      const anther = new THREE.Mesh(antherGeo, pistilMat);
      anther.position.set(0, 0.57, -0.04);

      stamenBranch.add(filament, anther);
      holder.add(stamenBranch);
      head.add(holder);
      this.stamens.push(stamenBranch);
    }

    // 4. Dramatic 3D lighting (no particles, pure flower on black void)
    const coreLight = new THREE.PointLight(0xff9433, 1.2, 9.5, 1.0);
    coreLight.position.set(0, 0.52, 0);
    head.add(coreLight);
    this.coreLight = coreLight;

    const keyLight = new THREE.DirectionalLight(0xff884d, 3.8);
    keyLight.position.set(4.5, 5.5, 4.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf2293a, 4.2);
    rimLight.position.set(-4.8, 3.2, -3.5);
    scene.add(rimLight);

    const frontFill = new THREE.DirectionalLight(0xd9381e, 1.9);
    frontFill.position.set(1.2, 1.8, 5.5);
    scene.add(frontFill);

    const underFill = new THREE.DirectionalLight(0x8c1926, 1.3);
    underFill.position.set(0, -4.0, 2.5);
    scene.add(underFill);

    const ambient = new THREE.AmbientLight(0x521218, 1.35);
    scene.add(ambient);

    this.update(0, 0, 0);
  }

  update(_dt: number, progress: number, elapsed: number): void {
    if (
      !this.rootGroup ||
      !this.headGroup ||
      !this.stemCurve ||
      !this.stemGeometry
    ) {
      return;
    }

    const state = computeBloomState(progress);

    // Stem upward growth via drawRange
    const activeSegments = Math.max(
      2,
      Math.round(state.stemGrow * STEM_TUBULAR_SEGMENTS),
    );
    const indicesPerSegment = STEM_RADIAL_SEGMENTS * 6;
    this.stemGeometry.setDrawRange(0, activeSegments * indicesPerSegment);

    const tipT = activeSegments / STEM_TUBULAR_SEGMENTS;
    const tipPoint = this.stemCurve.getPointAt(tipT);
    const tipTangent = this.stemCurve.getTangentAt(tipT);

    this.headGroup.position.copy(tipPoint);
    this.headGroup.rotation.z = -tipTangent.x * 0.45;
    this.headGroup.rotation.x = tipTangent.z * 0.45;

    const headScale = 0.34 + 0.66 * smoothstep(0.0, 0.3, progress);
    this.headGroup.scale.setScalar(headScale);

    // Thorns appear progressively once stem passes their t position
    for (const thorn of this.thorns) {
      const reveal = smoothstep(
        thorn.t - 0.06,
        thorn.t + 0.08,
        state.stemGrow * (0.35 + 0.65 * state.thornReveal + 0.01),
      );
      const size = state.stemGrow >= thorn.t * 0.92 ? reveal : 0;
      thorn.mesh.scale.setScalar(size);
    }

    // Sepals curl outward first
    for (let i = 0; i < this.sepals.length; i += 1) {
      const sepal = this.sepals[i];
      const wobble = Math.sin(elapsed * 0.8 + i) * 0.018 * state.sepalOpen;
      sepal.rotation.x = -0.1 + state.sepalOpen * 2.15 + wobble;
    }

    // 3 staggered petal layers
    for (let i = 0; i < this.outerPetals.length; i += 1) {
      const { mesh, stagger } = this.outerPetals[i];
      const localOpen = smoothstep(stagger, 1.0, state.outerPetalOpen);
      const breathe = Math.sin(elapsed * 0.9 + i * 1.1) * 0.02 * localOpen;
      mesh.rotation.x = -0.14 + localOpen * 1.18 + breathe;
    }

    for (let i = 0; i < this.midPetals.length; i += 1) {
      const { mesh, stagger } = this.midPetals[i];
      const localOpen = smoothstep(stagger, 1.0, state.midPetalOpen);
      const breathe = Math.sin(elapsed * 1.05 + i * 0.9) * 0.018 * localOpen;
      mesh.rotation.x = -0.16 + localOpen * 0.88 + breathe;
    }

    for (let i = 0; i < this.innerPetals.length; i += 1) {
      const { mesh, stagger } = this.innerPetals[i];
      const localOpen = smoothstep(stagger, 1.0, state.innerPetalOpen);
      const breathe = Math.sin(elapsed * 1.2 + i * 0.8) * 0.016 * localOpen;
      mesh.rotation.x = -0.18 + localOpen * 0.58 + breathe;
    }

    // Stamens flare outward inside the glowing crown
    for (let i = 0; i < this.stamens.length; i += 1) {
      const branch = this.stamens[i];
      const sway = Math.sin(elapsed * 1.4 + i) * 0.02 * state.stamenSpread;
      branch.rotation.x = 0.05 + state.stamenSpread * 0.42 + sway;
      branch.scale.setScalar(0.35 + 0.65 * state.stamenSpread);
    }

    // Incandescent breathing pulse in core pistil and internal point light
    const pulse = 0.9 + 0.14 * Math.sin(elapsed * 1.85);
    if (this.coreMaterial) {
      this.coreMaterial.emissiveIntensity =
        (0.65 + state.coreGlow * 2.8) * pulse;
    }
    if (this.innerPetalMaterial) {
      this.innerPetalMaterial.emissiveIntensity =
        (0.18 + state.coreGlow * 0.62) * pulse;
    }
    if (this.coreLight) {
      this.coreLight.intensity = (0.8 + state.coreGlow * 24.0) * pulse;
    }

    // Subtle organic idle sway
    this.rootGroup.rotation.z = Math.sin(elapsed * 0.55) * 0.022 * state.stemGrow;
    this.rootGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.055;
  }

  getPhaseLabel(progress: number): string {
    return getBloomPhaseLabel(progress);
  }

  getPoem(): PoemSpec {
    return LO_FATAL_POEM;
  }

  dispose(): void {
    if (this.sceneRef) {
      this.sceneRef.clear();
      this.sceneRef = null;
    }
    for (const geo of this.geometriesToDispose) {
      geo.dispose();
    }
    for (const mat of this.materialsToDispose) {
      mat.dispose();
    }
    this.geometriesToDispose.length = 0;
    this.materialsToDispose.length = 0;
    this.thorns = [];
    this.sepals = [];
    this.outerPetals = [];
    this.midPetals = [];
    this.innerPetals = [];
    this.stamens = [];
    this.rootGroup = null;
    this.headGroup = null;
    this.stemCurve = null;
    this.stemGeometry = null;
    this.coreMaterial = null;
    this.innerPetalMaterial = null;
    this.coreLight = null;
  }
}
