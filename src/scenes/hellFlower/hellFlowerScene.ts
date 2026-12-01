import * as THREE from 'three';
import type { AsciiScene, PoemSpec } from '../../engine/types';
import { computeBloomState, getBloomPhaseLabel, smoothstep } from './bloomCurves';
import {
  createLightBeamMaterial,
  createLycorisStamenGeometry,
  createLycorisStemCurve,
  createLycorisStemGeometry,
  createLycorisTepalGeometry,
  createSpatheBractGeometry,
} from './flowerGeometry';
import { LO_FATAL_POEM } from './poem';

interface TepalEntry {
  readonly mesh: THREE.Mesh;
  readonly basePitch: number;
  readonly stagger: number;
  readonly phase: number;
}

interface StamenEntry {
  readonly mesh: THREE.Mesh;
  readonly baseYaw: number;
  readonly basePitch: number;
  readonly stagger: number;
  readonly phase: number;
}

interface FloretEntry {
  readonly group: THREE.Group;
  readonly baseYaw: number;
  readonly targetTilt: number;
  readonly stagger: number;
  readonly tepals: TepalEntry[];
  readonly stamens: StamenEntry[];
}

interface DustMote {
  x: number;
  y: number;
  z: number;
  readonly speedX: number;
  readonly speedY: number;
  readonly phase: number;
  readonly baseScale: number;
}

const STEM_TUBULAR_SEGMENTS = 56;
const STEM_RADIAL_SEGMENTS = 10;
const DUST_COUNT = 30;

export class HellFlowerScene implements AsciiScene {
  readonly id = 'hell-flower';
  readonly title = 'Lycoris radiata · Flor del Infierno';
  readonly autoDurationSeconds = 10.0;

  private sceneRef: THREE.Scene | null = null;
  private stemPivotGroup: THREE.Group | null = null;
  private umbelGroup: THREE.Group | null = null;
  private stemCurve: THREE.CatmullRomCurve3 | null = null;
  private stemGeometry: THREE.BufferGeometry | null = null;
  private spathes: THREE.Mesh[] = [];
  private florets: FloretEntry[] = [];
  private umbelLight: THREE.PointLight | null = null;
  private lightShaftMaterials: THREE.ShaderMaterial[] = [];
  private dustMesh: THREE.InstancedMesh | null = null;
  private dustMotes: DustMote[] = [];
  private readonly dummyMatrix = new THREE.Object3D();

  private readonly geometriesToDispose: THREE.BufferGeometry[] = [];
  private readonly materialsToDispose: THREE.Material[] = [];

  mount(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    cameraTarget?: THREE.Vector3,
  ): void {
    this.sceneRef = scene;

    // Frame the wide spider-lily crown comfortably on the right with clear margin from the poem.
    camera.position.set(0.15, 1.15, 8.45);
    if (cameraTarget) {
      cameraTarget.set(-1.32, -0.35, 0);
    } else {
      camera.lookAt(-1.32, -0.35, 0);
    }

    // 1. Background dim cool-white light shafts entering behind the flower
    const lightShaftsGroup = new THREE.Group();
    lightShaftsGroup.position.set(0.2, 0.25, -2.65);
    lightShaftsGroup.rotation.z = -0.46; // Diagonal entry from upper-right to lower-left
    scene.add(lightShaftsGroup);

    const beamSpecs = [
      { x: -1.45, y: 0.25, z: -0.65, w: 1.45, h: 8.2, rotY: 0.08, op: 0.11, phase: 0.4 },
      { x: -0.35, y: 0.1, z: -0.25, w: 2.1, h: 8.6, rotY: -0.05, op: 0.15, phase: 1.6 },
      { x: 0.75, y: 0.2, z: -0.45, w: 1.7, h: 8.2, rotY: 0.1, op: 0.13, phase: 2.8 },
      { x: 1.85, y: -0.05, z: -0.8, w: 1.35, h: 7.8, rotY: -0.08, op: 0.10, phase: 4.1 },
      { x: 0.2, y: 0.4, z: -1.05, w: 2.4, h: 8.8, rotY: 0.03, op: 0.11, phase: 5.2 },
    ];

    for (const spec of beamSpecs) {
      const geo = new THREE.PlaneGeometry(spec.w, spec.h, 1, 1);
      const mat = createLightBeamMaterial(spec.phase, spec.op);
      this.geometriesToDispose.push(geo);
      this.materialsToDispose.push(mat);
      this.lightShaftMaterials.push(mat);

      const beam = new THREE.Mesh(geo, mat);
      beam.position.set(spec.x, spec.y, spec.z);
      beam.rotation.y = spec.rotY;
      lightShaftsGroup.add(beam);
    }

    // 2. Sparse floating dust motes drifting softly in the air
    const dustGeo = new THREE.SphereGeometry(0.024, 5, 4);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xa4b0bf,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this.geometriesToDispose.push(dustGeo);
    this.materialsToDispose.push(dustMat);

    const dustInstanced = new THREE.InstancedMesh(dustGeo, dustMat, DUST_COUNT);
    dustInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(dustInstanced);
    this.dustMesh = dustInstanced;

    for (let i = 0; i < DUST_COUNT; i += 1) {
      const seed = (i * 1.61803398875) % 1;
      const seed2 = ((i * 2.718281828) % 1);
      const seed3 = ((i * 3.141592653) % 1);
      this.dustMotes.push({
        x: -1.6 + seed * 4.4,
        y: -2.1 + seed2 * 4.6,
        z: -2.4 + seed3 * 3.4,
        speedX: 0.055 + (i % 5) * 0.015,
        speedY: 0.022 + (i % 4) * 0.01,
        phase: i * 1.37,
        baseScale: 0.65 + (i % 4) * 0.22,
      });
    }

    // 3. Lycoris radiata rooted stalk pivot (anchored at bottom for natural wind sway)
    const stemPivot = new THREE.Group();
    stemPivot.position.set(0.0, -2.25, 0.0);
    scene.add(stemPivot);
    this.stemPivotGroup = stemPivot;

    const curve = createLycorisStemCurve();
    this.stemCurve = curve;
    const stemGeo = createLycorisStemGeometry(
      curve,
      STEM_TUBULAR_SEGMENTS,
      STEM_RADIAL_SEGMENTS,
    );
    this.stemGeometry = stemGeo;
    this.geometriesToDispose.push(stemGeo);

    const stemMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.06,
      emissive: new THREE.Color('#132410'),
      emissiveIntensity: 0.35,
    });
    this.materialsToDispose.push(stemMat);

    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    stemPivot.add(stemMesh);

    // 4. Umbel head riding at top of stalk
    const umbel = new THREE.Group();
    stemPivot.add(umbel);
    this.umbelGroup = umbel;

    // Two papery spathe bracts wrapping the umbel base
    const spatheGeo = createSpatheBractGeometry();
    const spatheMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.04,
      emissive: new THREE.Color('#222614'),
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
    });
    this.geometriesToDispose.push(spatheGeo);
    this.materialsToDispose.push(spatheMat);

    for (let i = 0; i < 2; i += 1) {
      const holder = new THREE.Group();
      holder.rotation.y = i * Math.PI + 0.35;
      const spathe = new THREE.Mesh(spatheGeo, spatheMat);
      spathe.position.set(0, -0.02, 0.075);
      holder.add(spathe);
      umbel.add(holder);
      this.spathes.push(spathe);
    }

    // Shared pedicel & tepal geometry + varied sweeping stamen geometries
    const pedicelGeo = new THREE.CylinderGeometry(0.016, 0.02, 0.22, 6);
    pedicelGeo.translate(0, 0.11, 0);
    const pedicelMat = new THREE.MeshStandardMaterial({
      color: 0x4b752f,
      roughness: 0.6,
      emissive: 0x16260d,
      emissiveIntensity: 0.35,
    });
    this.geometriesToDispose.push(pedicelGeo);
    this.materialsToDispose.push(pedicelMat);

    const tepalGeo = createLycorisTepalGeometry(0.64, 0.088, 4.75);
    const tepalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.06,
      emissive: new THREE.Color('#47040b'),
      emissiveIntensity: 0.36,
      side: THREE.DoubleSide,
    });
    this.geometriesToDispose.push(tepalGeo);
    this.materialsToDispose.push(tepalMat);

    // 4 well-separated sweeping stamens per floret with distinct lengths, curls, and spread
    // so every filament traces its own delicate 1-cell ASCII arc instead of bundling.
    const stamenGeos = [
      createLycorisStamenGeometry(2.35, 0.42, 0.0),
      createLycorisStamenGeometry(2.52, 0.72, 0.0),
      createLycorisStamenGeometry(2.18, 1.05, 0.0),
      createLycorisStamenGeometry(1.92, 0.58, 0.0),
    ];
    const stamenMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.05,
      emissive: new THREE.Color('#800c1a'),
      emissiveIntensity: 0.68,
    });
    this.geometriesToDispose.push(...stamenGeos);
    this.materialsToDispose.push(stamenMat);

    // 6 florets with varied tilts so stamens radiate naturally across 3D space
    const floretCount = 6;
    const floretTilts = [1.46, 1.08, 1.38, 1.15, 1.48, 1.02];
    for (let f = 0; f < floretCount; f += 1) {
      const azimuth = (f / floretCount) * Math.PI * 2 + (f % 2 === 0 ? 0.14 : -0.11);
      const floretHolder = new THREE.Group();
      floretHolder.rotation.y = azimuth;

      const floretGroup = new THREE.Group();
      floretGroup.position.set(0, 0.02, 0.03);
      floretHolder.add(floretGroup);
      umbel.add(floretHolder);

      const pedicel = new THREE.Mesh(pedicelGeo, pedicelMat);
      floretGroup.add(pedicel);

      const flowerHead = new THREE.Group();
      flowerHead.position.y = 0.21;
      floretGroup.add(flowerHead);

      // 6 narrow ruffled crimson tepals around each floret
      const tepals: TepalEntry[] = [];
      for (let t = 0; t < 6; t += 1) {
        const tHolder = new THREE.Group();
        tHolder.rotation.y = (t / 6) * Math.PI * 2;
        const tepal = new THREE.Mesh(tepalGeo, tepalMat);
        tepal.position.set(0, 0, 0.036);
        tepal.morphTargetInfluences = [0];
        tHolder.add(tepal);
        flowerHead.add(tHolder);
        tepals.push({
          mesh: tepal,
          basePitch: 0.28 + (t % 2) * 0.12,
          stagger: ((f + t) % 4) * 0.04,
          phase: f * 1.1 + t * 0.7,
        });
      }

      // 4 widely fanned stamens separated in BOTH yaw and pitch so they never merge into bars
      const stamens: StamenEntry[] = [];
      const yawOffsets = [-0.62, -0.18, 0.24, 0.64];
      const pitchOffsets = [0.34, -0.22, 0.14, -0.34];
      for (let s = 0; s < stamenGeos.length; s += 1) {
        const stamen = new THREE.Mesh(stamenGeos[s], stamenMat);
        stamen.position.set((s - 1.5) * 0.016, 0.03, 0.01);
        stamen.morphTargetInfluences = [0];
        flowerHead.add(stamen);
        stamens.push({
          mesh: stamen,
          baseYaw: yawOffsets[s] + (f % 2 === 0 ? 0.08 : -0.08),
          basePitch: pitchOffsets[s],
          stagger: ((f * 2 + s) % 4) * 0.04,
          phase: f * 1.4 + s * 1.15,
        });
      }

      this.florets.push({
        group: floretGroup,
        baseYaw: azimuth,
        targetTilt: floretTilts[f],
        stagger: (f % 3) * 0.045,
        tepals,
        stamens,
      });
    }

    // 5. Cinematic lighting matching the soft white backlight shafts
    const umbelLight = new THREE.PointLight(0xff2b3a, 0.6, 7.5, 1.2);
    umbelLight.position.set(0, 0.25, 0.15);
    umbel.add(umbelLight);
    this.umbelLight = umbelLight;

    const keyLight = new THREE.DirectionalLight(0xfff0ea, 3.2);
    keyLight.position.set(3.8, 5.2, 4.5);
    scene.add(keyLight);

    const backRimLight = new THREE.DirectionalLight(0xe8eeff, 2.8);
    backRimLight.position.set(-2.5, 4.2, -4.5);
    scene.add(backRimLight);

    const fillLight = new THREE.DirectionalLight(0xff4a58, 1.35);
    fillLight.position.set(1.5, -2.5, 4.0);
    scene.add(fillLight);

    const ambient = new THREE.AmbientLight(0x3a2026, 1.15);
    scene.add(ambient);

    this.update(0, 0, 0);
  }

  update(dt: number, progress: number, elapsed: number): void {
    const state = computeBloomState(progress);
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);

    // Subtle atmospheric drift on dim white background light shafts
    for (const mat of this.lightShaftMaterials) {
      mat.uniforms.uTime.value = elapsed;
    }

    // Gentle breeze gust signal (multi-harmonic natural cadence)
    const gust =
      Math.sin(elapsed * 0.65) * 0.58 +
      Math.sin(elapsed * 1.42 + 1.2) * 0.28 +
      Math.sin(elapsed * 0.29 + 2.5) * 0.14;

    // Update sparse floating dust motes drifting with the light breeze
    if (this.dustMesh) {
      for (let i = 0; i < this.dustMotes.length; i += 1) {
        const mote = this.dustMotes[i];
        mote.x += (mote.speedX + gust * 0.035) * clampedDt;
        mote.y += (mote.speedY + Math.sin(elapsed * 0.8 + mote.phase) * 0.025) * clampedDt;

        if (mote.x > 2.9) mote.x = -1.7;
        if (mote.x < -1.7) mote.x = 2.9;
        if (mote.y > 2.6) mote.y = -2.2;
        if (mote.y < -2.2) mote.y = 2.6;

        const twinkle = 0.6 + 0.4 * Math.sin(elapsed * 1.3 + mote.phase);
        this.dummyMatrix.position.set(mote.x, mote.y, mote.z);
        this.dummyMatrix.scale.setScalar(mote.baseScale * twinkle);
        this.dummyMatrix.updateMatrix();
        this.dustMesh.setMatrixAt(i, this.dummyMatrix.matrix);
      }
      this.dustMesh.instanceMatrix.needsUpdate = true;
    }

    if (
      !this.stemPivotGroup ||
      !this.umbelGroup ||
      !this.stemCurve ||
      !this.stemGeometry
    ) {
      return;
    }

    // Stalk growth from base to apex
    const activeSegments = Math.max(
      2,
      Math.round(state.stemGrow * STEM_TUBULAR_SEGMENTS),
    );
    const indicesPerSegment = STEM_RADIAL_SEGMENTS * 6;
    this.stemGeometry.setDrawRange(0, activeSegments * indicesPerSegment);

    const tipT = activeSegments / STEM_TUBULAR_SEGMENTS;
    const tipPoint = this.stemCurve.getPointAt(tipT);
    const tipTangent = this.stemCurve.getTangentAt(tipT);

    // Gentle wind sway anchored at stalk base + secondary lag at umbel head
    this.stemPivotGroup.rotation.z = gust * 0.048 * state.stemGrow;
    this.stemPivotGroup.rotation.x =
      Math.sin(elapsed * 0.48 + 0.7) * 0.024 * state.stemGrow;

    const lagGust =
      Math.sin((elapsed - 0.35) * 0.65) * 0.58 +
      Math.sin((elapsed - 0.35) * 1.42 + 1.2) * 0.28;

    this.umbelGroup.position.copy(tipPoint);
    this.umbelGroup.rotation.z = -tipTangent.x * 0.4 + lagGust * 0.032;
    this.umbelGroup.rotation.x =
      tipTangent.z * 0.4 + Math.sin((elapsed - 0.35) * 0.48) * 0.018;

    const umbelScale = 0.55 + 0.45 * smoothstep(0.0, 0.28, progress);
    this.umbelGroup.scale.setScalar(umbelScale);

    // Papery spathes peel open downward
    for (let i = 0; i < this.spathes.length; i += 1) {
      const spathe = this.spathes[i];
      const flutter = Math.sin(elapsed * 1.2 + i * 2.1) * 0.025 * state.spathePeel;
      spathe.rotation.x = 0.08 + state.spathePeel * 1.85 + flutter;
    }

    // Florets spread radially; tepals curl backward; long stamens unfurl skyward
    const gustAmp = 0.55 + 0.45 * Math.abs(gust);
    for (const floret of this.florets) {
      const localSpread = smoothstep(floret.stagger, 1.0, state.floretSpread);
      const floretBreeze =
        Math.sin(elapsed * 1.15 + floret.baseYaw) * 0.028 * gustAmp * localSpread;
      floret.group.rotation.x = 0.1 + localSpread * floret.targetTilt + floretBreeze;

      for (const tepal of floret.tepals) {
        const localCurl = smoothstep(tepal.stagger, 1.0, state.tepalCurl);
        if (tepal.mesh.morphTargetInfluences) {
          tepal.mesh.morphTargetInfluences[0] = localCurl;
        }
        const flutter =
          Math.sin(elapsed * 1.65 + tepal.phase) * 0.03 * gustAmp * localCurl;
        tepal.mesh.rotation.x = 0.04 + localCurl * tepal.basePitch + flutter;
      }

      for (const stamen of floret.stamens) {
        const localUnfurl = smoothstep(stamen.stagger, 1.0, state.stamenUnfurl);
        if (stamen.mesh.morphTargetInfluences) {
          stamen.mesh.morphTargetInfluences[0] = localUnfurl;
        }
        const trembleZ =
          Math.sin(elapsed * 1.85 + stamen.phase) * 0.045 * gustAmp * localUnfurl;
        const trembleX =
          Math.cos(elapsed * 1.45 + stamen.phase * 1.3) *
          0.032 *
          gustAmp *
          localUnfurl;
        stamen.mesh.rotation.z = stamen.baseYaw * localUnfurl + trembleZ;
        stamen.mesh.rotation.x = stamen.basePitch * localUnfurl + trembleX;
      }
    }

    if (this.umbelLight) {
      this.umbelLight.intensity = 0.5 + state.radiance * 6.5;
    }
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
    this.lightShaftMaterials = [];
    this.spathes = [];
    this.florets = [];
    this.dustMotes = [];
    this.dustMesh = null;
    this.stemPivotGroup = null;
    this.umbelGroup = null;
    this.stemCurve = null;
    this.stemGeometry = null;
    this.umbelLight = null;
  }
}
