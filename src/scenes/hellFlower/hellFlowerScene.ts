import * as THREE from 'three';
import type { AsciiScene, PoemSpec } from '../../engine/types';
import { computeBloomState, getBloomPhaseLabel, smoothstep } from './bloomCurves';
import {
  applyHeroFresnelDarkening,
  createHeroOutlineMaterial,
  createLightBeamMaterial,
  createLycorisStamenGeometry,
  createLycorisStemCurve,
  createLycorisStemGeometry,
  createLycorisTepalGeometry,
  createSpatheBractGeometry,
} from './flowerGeometry';
import {
  applyGardenBloomAndWindShader,
  applyWindSwayShader,
  createCanopyClusterGeometry,
  createForestFloorGeometry,
  createForestGrassGeometry,
  createGardenStamenCrownGeometry,
  createGardenStemGeometry,
  createGardenTepalCrownGeometry,
  createTreeBranchGeometry,
  createTreeTrunkGeometry,
  getFloorHeight,
  type ForestWindUniforms,
  type GardenAnimationUniforms,
} from './forestGeometry';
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
const DUST_COUNT = 35;
const GRASS_COUNT = 95;

interface GardenSpot {
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly yaw: number;
  readonly leanX: number;
  readonly leanZ: number;
}

// 19 surrounding Lycoris radiata flowers arranged organically around and behind
// the Hero Flower, preserving a clean visual corridor around the hero & left poem.
const GARDEN_SPOTS: readonly GardenSpot[] = [
  // Midground right & center-right glade (clearly smaller & dimmer than hero)
  { x: 1.95, z: -1.1, scale: 0.7, yaw: 0.4, leanX: 0.04, leanZ: -0.05 },
  { x: 2.75, z: -1.9, scale: 0.66, yaw: 1.9, leanX: -0.03, leanZ: 0.04 },
  { x: 1.45, z: -2.45, scale: 0.72, yaw: 3.1, leanX: 0.05, leanZ: 0.03 },
  { x: 3.45, z: -0.85, scale: 0.64, yaw: 5.0, leanX: -0.05, leanZ: 0.02 },
  { x: 3.75, z: -2.55, scale: 0.68, yaw: 2.4, leanX: 0.03, leanZ: -0.04 },
  // Center-back glade visible behind/above the Hero Flower
  { x: 0.35, z: -2.85, scale: 0.72, yaw: 1.1, leanX: 0.02, leanZ: 0.05 },
  { x: -0.95, z: -3.15, scale: 0.68, yaw: 4.2, leanX: -0.04, leanZ: 0.02 },
  { x: 0.95, z: -3.85, scale: 0.74, yaw: 0.8, leanX: 0.03, leanZ: -0.03 },
  { x: 2.25, z: -3.55, scale: 0.68, yaw: 3.7, leanX: -0.02, leanZ: 0.04 },
  { x: -1.85, z: -2.25, scale: 0.66, yaw: 2.6, leanX: 0.05, leanZ: -0.02 },
  // Left & back-left twilight bed
  { x: -2.75, z: -1.55, scale: 0.64, yaw: 5.3, leanX: 0.03, leanZ: 0.04 },
  { x: -3.45, z: -3.15, scale: 0.7, yaw: 1.7, leanX: -0.04, leanZ: -0.03 },
  { x: -2.25, z: -4.25, scale: 0.68, yaw: 3.9, leanX: 0.02, leanZ: 0.05 },
  { x: -4.05, z: -1.95, scale: 0.62, yaw: 0.6, leanX: -0.03, leanZ: 0.03 },
  // Deeper forest background & subtle lower flank
  { x: -0.45, z: -4.75, scale: 0.72, yaw: 2.2, leanX: 0.04, leanZ: 0.02 },
  { x: 3.25, z: -4.35, scale: 0.68, yaw: 4.8, leanX: -0.05, leanZ: -0.02 },
  { x: -3.15, z: -4.85, scale: 0.7, yaw: 1.4, leanX: 0.03, leanZ: 0.04 },
  { x: 2.75, z: 0.95, scale: 0.62, yaw: 3.4, leanX: -0.04, leanZ: -0.03 },
  { x: -1.35, z: 1.35, scale: 0.6, yaw: 5.6, leanX: 0.03, leanZ: 0.03 },
];

interface TreeSpot {
  readonly x: number;
  readonly z: number;
  readonly scaleY: number;
  readonly scaleR: number;
  readonly yaw: number;
  readonly leanZ: number;
}

// 9 moody forest trunks framing the upper-right and background glade
// with clear gaps for the diagonal sunset god-rays.
const TREE_SPOTS: readonly TreeSpot[] = [
  { x: -3.8, z: -3.4, scaleY: 0.88, scaleR: 0.85, yaw: 0.4, leanZ: -0.04 },
  { x: -5.4, z: -5.2, scaleY: 0.98, scaleR: 0.96, yaw: 1.8, leanZ: 0.03 },
  { x: -2.1, z: -5.4, scaleY: 0.94, scaleR: 0.9, yaw: 3.1, leanZ: -0.02 },
  { x: -4.5, z: -6.8, scaleY: 1.05, scaleR: 1.02, yaw: 5.1, leanZ: 0.02 },
  { x: -0.1, z: -6.1, scaleY: 0.98, scaleR: 0.94, yaw: 2.2, leanZ: -0.03 },
  { x: 2.95, z: -3.6, scaleY: 0.86, scaleR: 0.86, yaw: 4.3, leanZ: 0.05 },
  { x: 4.65, z: -4.8, scaleY: 0.96, scaleR: 0.96, yaw: 0.9, leanZ: -0.04 },
  { x: 3.65, z: -6.4, scaleY: 1.02, scaleR: 1.0, yaw: 3.7, leanZ: 0.03 },
  { x: 5.2, z: -2.0, scaleY: 0.88, scaleR: 0.88, yaw: 5.6, leanZ: 0.04 },
];

export class HellFlowerScene implements AsciiScene {
  readonly id = 'hell-flower';
  readonly title = 'Lycoris radiata · Jardín del Ocaso';
  readonly autoDurationSeconds = 30.0;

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

  private readonly windUniforms: ForestWindUniforms = { uTime: { value: 0 } };
  private readonly gardenUniforms: GardenAnimationUniforms = {
    uTime: { value: 0 },
    uStemGrow: { value: 0.25 },
    uGardenBloom: { value: 0 },
  };

  private readonly geometriesToDispose: THREE.BufferGeometry[] = [];
  private readonly materialsToDispose: THREE.Material[] = [];

  mount(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    cameraTarget?: THREE.Vector3,
  ): void {
    this.sceneRef = scene;

    // Atmospheric twilight fog + matching deep dusk background
    scene.background = new THREE.Color(0x060306);
    scene.fog = new THREE.FogExp2(0x090508, 0.048);

    // High-angle diagonal camera looking downward focused closely on the Hero Lycoris
    // radiata on the right-center, keeping «Lo fatal» unobstructed on the left while
    // showcasing the garden, forest floor pools, trunks, canopy, and sunset rays.
    camera.position.set(1.85, 3.05, 5.65);
    if (cameraTarget) {
      cameraTarget.set(-1.42, -0.25, 0.0);
    } else {
      camera.lookAt(-1.42, -0.25, 0.0);
    }

    // 1. Undulating mossy 3D forest floor + instanced grass/ferns
    this.buildForestFloorAndGrass(scene);

    // 2. Moody 3D forest tree trunks, limbs, and overhead canopy with sunset gaps
    this.buildForestTreesAndCanopy(scene);

    // 3. Surrounding garden of 19 Lycoris radiata flowers (3 instanced draw calls)
    this.buildLycorisGarden(scene);

    // 4. Warm dusk sunset god-rays piercing diagonally from upper-right canopy gaps
    this.buildSunsetGodRays(scene);

    // 5. Sparse warm-amber dust motes drifting lazily through the sunset shafts
    this.buildDustMotes(scene);

    // 6. Hero Lycoris radiata with subtle dark-contour shader & Fresnel rim
    this.buildHeroFlower(scene);

    // 7. Dusk twilight lighting
    this.buildLighting(scene);

    this.update(0, 0, 0);
  }

  private buildForestFloorAndGrass(scene: THREE.Scene): void {
    const floorGeo = createForestFloorGeometry();
    const floorMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
    });
    this.geometriesToDispose.push(floorGeo);
    this.materialsToDispose.push(floorMat);

    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    scene.add(floorMesh);

    const grassGeo = createForestGrassGeometry();
    const grassMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.04,
      emissive: new THREE.Color('#061106'),
      emissiveIntensity: 0.16,
      side: THREE.DoubleSide,
    });
    applyWindSwayShader(grassMat, this.windUniforms, 0.085, 1.4);
    this.geometriesToDispose.push(grassGeo);
    this.materialsToDispose.push(grassMat);

    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, GRASS_COUNT);
    const dummy = new THREE.Object3D();
    let placed = 0;
    let attempt = 0;

    while (placed < GRASS_COUNT && attempt < GRASS_COUNT * 4) {
      attempt += 1;
      const s1 = (attempt * 0.61803398875) % 1;
      const s2 = (attempt * 0.75487766625) % 1;
      const s3 = (attempt * 0.56984029099) % 1;

      const angle = s1 * Math.PI * 2;
      const radius = 0.85 + Math.pow(s2, 0.72) * 11.2;
      const gx = Math.cos(angle) * radius;
      const gz = Math.sin(angle) * radius - 1.6;

      // Keep small clearing directly around the Hero stalk base
      if (Math.hypot(gx, gz) < 0.78) {
        continue;
      }

      // Avoid embedding grass inside tree trunks
      let nearTrunk = false;
      for (const tree of TREE_SPOTS) {
        if (Math.hypot(gx - tree.x, gz - tree.z) < 0.7) {
          nearTrunk = true;
          break;
        }
      }
      if (nearTrunk) {
        continue;
      }

      const gy = getFloorHeight(gx, gz) - 0.03;
      const scale = 0.65 + s3 * 0.85;
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(
        (s2 - 0.5) * 0.14,
        s3 * Math.PI * 2,
        (s1 - 0.5) * 0.14,
      );
      dummy.scale.set(scale, scale * (0.85 + s1 * 0.4), scale);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(placed, dummy.matrix);
      placed += 1;
    }

    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    scene.add(grassMesh);
  }

  private buildForestTreesAndCanopy(scene: THREE.Scene): void {
    const trunkGeo = createTreeTrunkGeometry();
    const trunkMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.03,
      emissive: new THREE.Color('#140d0a'),
      emissiveIntensity: 0.28,
    });
    this.geometriesToDispose.push(trunkGeo);
    this.materialsToDispose.push(trunkMat);

    const trunkMesh = new THREE.InstancedMesh(
      trunkGeo,
      trunkMat,
      TREE_SPOTS.length,
    );

    const branchGeo = createTreeBranchGeometry();
    const branchMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.03,
      emissive: new THREE.Color('#140d0a'),
      emissiveIntensity: 0.26,
    });
    this.geometriesToDispose.push(branchGeo);
    this.materialsToDispose.push(branchMat);

    const branchesPerTree = 3;
    const branchMesh = new THREE.InstancedMesh(
      branchGeo,
      branchMat,
      TREE_SPOTS.length * branchesPerTree,
    );

    const canopyGeo = createCanopyClusterGeometry();
    const canopyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      metalness: 0.02,
      emissive: new THREE.Color('#0f2410'),
      emissiveIntensity: 0.34,
      side: THREE.DoubleSide,
    });
    applyWindSwayShader(canopyMat, this.windUniforms, 0.055, 0.7);
    this.geometriesToDispose.push(canopyGeo);
    this.materialsToDispose.push(canopyMat);

    const canopySpots: Array<{
      x: number;
      y: number;
      z: number;
      scale: number;
      yaw: number;
      tilt: number;
    }> = [];

    const dummy = new THREE.Object3D();
    let branchIdx = 0;

    TREE_SPOTS.forEach((tree, idx) => {
      const baseY = getFloorHeight(tree.x, tree.z) - 0.18;
      dummy.position.set(tree.x, baseY, tree.z);
      dummy.rotation.set(0, tree.yaw, tree.leanZ);
      dummy.scale.set(tree.scaleR, tree.scaleY, tree.scaleR);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(idx, dummy.matrix);

      // Branches & foliage clusters positioned inside the high-diagonal upper frame
      // with open gaps on the upper-right where sunset god-rays pierce down.
      for (let b = 0; b < branchesPerTree; b += 1) {
        const bHeight = baseY + (2.05 + b * 0.62) * tree.scaleY;
        const bYaw = tree.yaw + b * 2.15 + 0.4;
        const bPitch = 0.72 + (b % 2) * 0.22;

        dummy.position.set(tree.x, bHeight, tree.z);
        dummy.rotation.set(bPitch, bYaw, 0, 'YXZ');
        dummy.scale.setScalar(0.76 + (b % 2) * 0.22);
        dummy.updateMatrix();
        branchMesh.setMatrixAt(branchIdx, dummy.matrix);
        branchIdx += 1;

        const tipDist = 1.65;
        const cx = tree.x + Math.sin(bYaw) * Math.sin(bPitch) * tipDist;
        const cy = bHeight + Math.cos(bPitch) * tipDist;
        const cz = tree.z + Math.cos(bYaw) * Math.sin(bPitch) * tipDist;

        for (let k = 0; k < 3; k += 1) {
          const jx = cx + Math.cos(k * 2.1 + idx) * 0.85;
          const jy = Math.min(2.15, cy + (k - 1) * 0.28);
          const jz = cz + Math.sin(k * 2.1 + idx) * 0.85;

          // Keep clean diagonal canopy gaps in the upper-right for sunset shafts
          if (jx > 0.6 && jx < 3.4 && jy > 0.8 && jy < 2.25 && jz > -5.5) {
            continue;
          }

          canopySpots.push({
            x: jx,
            y: jy,
            z: jz,
            scale: 0.95 + ((idx + k) % 3) * 0.22,
            yaw: bYaw + k * 1.7,
            tilt: 0.15 + (k % 2) * 0.2,
          });
        }
      }
    });

    // Framing overhanging canopy leaf silhouettes across top-center & top-right edge
    const overhangSpots = [
      { x: -1.1, y: 1.65, z: -3.2, scale: 1.25, yaw: 0.7, tilt: 0.28 },
      { x: 0.25, y: 1.85, z: -3.9, scale: 1.15, yaw: 2.1, tilt: 0.24 },
      { x: 3.65, y: 1.55, z: -2.4, scale: 1.28, yaw: 3.9, tilt: 0.3 },
      { x: 2.85, y: 1.95, z: -4.4, scale: 1.2, yaw: 1.2, tilt: 0.25 },
      { x: -2.6, y: 1.55, z: -2.8, scale: 1.3, yaw: 4.5, tilt: 0.26 },
      { x: 1.35, y: 2.05, z: -4.9, scale: 1.18, yaw: 2.9, tilt: 0.22 },
    ];
    canopySpots.push(...overhangSpots);

    const canopyMesh = new THREE.InstancedMesh(
      canopyGeo,
      canopyMat,
      canopySpots.length,
    );
    canopySpots.forEach((spot, idx) => {
      dummy.position.set(spot.x, spot.y, spot.z);
      dummy.rotation.set(spot.tilt, spot.yaw, 0, 'YXZ');
      dummy.scale.setScalar(spot.scale);
      dummy.updateMatrix();
      canopyMesh.setMatrixAt(idx, dummy.matrix);
    });

    trunkMesh.instanceMatrix.needsUpdate = true;
    branchMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceMatrix.needsUpdate = true;

    scene.add(trunkMesh);
    scene.add(branchMesh);
    scene.add(canopyMesh);
  }

  private buildLycorisGarden(scene: THREE.Scene): void {
    const stemGeo = createGardenStemGeometry();
    const tepalGeo = createGardenTepalCrownGeometry();
    const stamenGeo = createGardenStamenCrownGeometry();

    const stemMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.04,
      emissive: new THREE.Color('#163012'),
      emissiveIntensity: 0.36,
    });
    const tepalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.04,
      emissive: new THREE.Color('#400610'),
      emissiveIntensity: 0.36,
      side: THREE.DoubleSide,
    });
    const stamenMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.46,
      metalness: 0.04,
      emissive: new THREE.Color('#610c1c'),
      emissiveIntensity: 0.46,
      side: THREE.DoubleSide,
    });

    applyGardenBloomAndWindShader(stemMat, this.gardenUniforms, false);
    applyGardenBloomAndWindShader(tepalMat, this.gardenUniforms, true);
    applyGardenBloomAndWindShader(stamenMat, this.gardenUniforms, true);

    this.geometriesToDispose.push(stemGeo, tepalGeo, stamenGeo);
    this.materialsToDispose.push(stemMat, tepalMat, stamenMat);

    const count = GARDEN_SPOTS.length;
    const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, count);
    const tepalInst = new THREE.InstancedMesh(tepalGeo, tepalMat, count);
    const stamenInst = new THREE.InstancedMesh(stamenGeo, stamenMat, count);

    const dummy = new THREE.Object3D();
    GARDEN_SPOTS.forEach((spot, i) => {
      const y = getFloorHeight(spot.x, spot.z) - 0.04;
      dummy.position.set(spot.x, y, spot.z);
      dummy.rotation.set(spot.leanX, spot.yaw, spot.leanZ, 'YXZ');
      dummy.scale.setScalar(spot.scale);
      dummy.updateMatrix();

      stemInst.setMatrixAt(i, dummy.matrix);
      tepalInst.setMatrixAt(i, dummy.matrix);
      stamenInst.setMatrixAt(i, dummy.matrix);
    });

    stemInst.instanceMatrix.needsUpdate = true;
    tepalInst.instanceMatrix.needsUpdate = true;
    stamenInst.instanceMatrix.needsUpdate = true;

    scene.add(stemInst);
    scene.add(tepalInst);
    scene.add(stamenInst);
  }

  private buildSunsetGodRays(scene: THREE.Scene): void {
    // 7 angled volumetric shafts entering diagonally from upper-right canopy gaps
    // down onto the Hero Flower and surrounding Lycoris radiata garden.
    const rayGroup = new THREE.Group();
    rayGroup.position.set(1.25, 0.85, -1.25);
    rayGroup.rotation.z = -0.54;
    scene.add(rayGroup);

    const beamSpecs = [
      { x: -0.95, y: 0.15, z: 0.45, w: 1.35, h: 8.6, rotY: 0.18, op: 0.22, phase: 0.3 },
      { x: -0.05, y: 0.25, z: 0.05, w: 1.85, h: 9.0, rotY: -0.16, op: 0.28, phase: 1.5 },
      { x: 0.85, y: 0.1, z: -0.4, w: 1.55, h: 8.8, rotY: 0.24, op: 0.24, phase: 2.7 },
      { x: 1.8, y: 0.2, z: -1.0, w: 1.75, h: 9.0, rotY: -0.1, op: 0.21, phase: 3.9 },
      { x: 2.65, y: 0.05, z: -1.65, w: 1.45, h: 8.4, rotY: 0.2, op: 0.17, phase: 5.0 },
      { x: -1.85, y: -0.05, z: -0.85, w: 1.25, h: 8.2, rotY: -0.22, op: 0.15, phase: 6.1 },
      { x: 0.55, y: 0.35, z: -2.05, w: 2.15, h: 9.4, rotY: 0.05, op: 0.18, phase: 7.3 },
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
      rayGroup.add(beam);
    }
  }

  private buildDustMotes(scene: THREE.Scene): void {
    const dustGeo = new THREE.SphereGeometry(0.024, 5, 4);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xf4c582,
      transparent: true,
      opacity: 0.48,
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
      const seed2 = (i * 2.718281828) % 1;
      const seed3 = (i * 3.141592653) % 1;
      this.dustMotes.push({
        x: -2.4 + seed * 6.4,
        y: -1.9 + seed2 * 4.8,
        z: -4.2 + seed3 * 5.2,
        speedX: -0.045 - (i % 4) * 0.012,
        speedY: -0.018 + (i % 5) * 0.011,
        phase: i * 1.37,
        baseScale: 0.65 + (i % 4) * 0.22,
      });
    }
  }

  private buildHeroFlower(scene: THREE.Scene): void {
    const stemPivot = new THREE.Group();
    stemPivot.position.set(0.0, getFloorHeight(0, 0), 0.0);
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
      roughness: 0.54,
      metalness: 0.06,
      emissive: new THREE.Color('#245218'),
      emissiveIntensity: 0.58,
    });
    applyHeroFresnelDarkening(stemMat, 0.58);
    const stemOutlineMat = createHeroOutlineMaterial(0.078, false);
    this.materialsToDispose.push(stemMat, stemOutlineMat);

    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    const stemOutlineMesh = new THREE.Mesh(stemGeo, stemOutlineMat);
    stemPivot.add(stemMesh);
    stemPivot.add(stemOutlineMesh);

    const umbel = new THREE.Group();
    stemPivot.add(umbel);
    this.umbelGroup = umbel;

    // Two papery spathe bracts wrapping the umbel base
    const spatheGeo = createSpatheBractGeometry();
    const spatheMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.04,
      emissive: new THREE.Color('#2f3818'),
      emissiveIntensity: 0.42,
      side: THREE.DoubleSide,
    });
    applyHeroFresnelDarkening(spatheMat, 0.52);
    const spatheOutlineMat = createHeroOutlineMaterial(0.068, true);
    this.geometriesToDispose.push(spatheGeo);
    this.materialsToDispose.push(spatheMat, spatheOutlineMat);

    for (let i = 0; i < 2; i += 1) {
      const holder = new THREE.Group();
      holder.rotation.y = i * Math.PI + 0.35;
      const spathe = new THREE.Mesh(spatheGeo, spatheMat);
      spathe.position.set(0, -0.02, 0.075);
      const spatheOutline = new THREE.Mesh(spatheGeo, spatheOutlineMat);
      spathe.add(spatheOutline);
      holder.add(spathe);
      umbel.add(holder);
      this.spathes.push(spathe);
    }

    // Shared pedicel & tepal geometry + varied sweeping stamen geometries
    const pedicelGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.22, 6);
    pedicelGeo.translate(0, 0.11, 0);
    const pedicelMat = new THREE.MeshStandardMaterial({
      color: 0x629b3e,
      roughness: 0.54,
      emissive: 0x204214,
      emissiveIntensity: 0.48,
    });
    applyHeroFresnelDarkening(pedicelMat, 0.52);
    const pedicelOutlineMat = createHeroOutlineMaterial(0.066, false);
    this.geometriesToDispose.push(pedicelGeo);
    this.materialsToDispose.push(pedicelMat, pedicelOutlineMat);

    const tepalGeo = createLycorisTepalGeometry(0.64, 0.088, 4.75);
    const tepalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.4,
      metalness: 0.06,
      emissive: new THREE.Color('#66040e'),
      emissiveIntensity: 0.48,
      side: THREE.DoubleSide,
    });
    applyHeroFresnelDarkening(tepalMat, 0.65);
    const tepalOutlineMat = createHeroOutlineMaterial(0.072, true);
    this.geometriesToDispose.push(tepalGeo);
    this.materialsToDispose.push(tepalMat, tepalOutlineMat);

    const stamenGeos = [
      createLycorisStamenGeometry(2.35, 0.42, 0.0),
      createLycorisStamenGeometry(2.52, 0.72, 0.0),
      createLycorisStamenGeometry(2.18, 1.05, 0.0),
      createLycorisStamenGeometry(1.92, 0.58, 0.0),
    ];
    const stamenMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.3,
      metalness: 0.05,
      emissive: new THREE.Color('#9e0e1e'),
      emissiveIntensity: 0.78,
    });
    const stamenOutlineMat = createHeroOutlineMaterial(0.026, false);
    this.geometriesToDispose.push(...stamenGeos);
    this.materialsToDispose.push(stamenMat, stamenOutlineMat);

    const floretCount = 6;
    const floretTilts = [1.46, 1.08, 1.38, 1.15, 1.48, 1.02];
    for (let f = 0; f < floretCount; f += 1) {
      const azimuth =
        (f / floretCount) * Math.PI * 2 + (f % 2 === 0 ? 0.14 : -0.11);
      const floretHolder = new THREE.Group();
      floretHolder.rotation.y = azimuth;

      const floretGroup = new THREE.Group();
      floretGroup.position.set(0, 0.02, 0.03);
      floretHolder.add(floretGroup);
      umbel.add(floretHolder);

      const pedicel = new THREE.Mesh(pedicelGeo, pedicelMat);
      pedicel.add(new THREE.Mesh(pedicelGeo, pedicelOutlineMat));
      floretGroup.add(pedicel);

      const flowerHead = new THREE.Group();
      flowerHead.position.y = 0.21;
      floretGroup.add(flowerHead);

      const tepals: TepalEntry[] = [];
      for (let t = 0; t < 6; t += 1) {
        const tHolder = new THREE.Group();
        tHolder.rotation.y = (t / 6) * Math.PI * 2;
        const tepal = new THREE.Mesh(tepalGeo, tepalMat);
        tepal.position.set(0, 0, 0.036);
        tepal.morphTargetInfluences = [0];

        const tepalOutline = new THREE.Mesh(tepalGeo, tepalOutlineMat);
        tepalOutline.morphTargetInfluences = tepal.morphTargetInfluences;
        tepal.add(tepalOutline);

        tHolder.add(tepal);
        flowerHead.add(tHolder);
        tepals.push({
          mesh: tepal,
          basePitch: 0.28 + (t % 2) * 0.12,
          stagger: ((f + t) % 4) * 0.04,
          phase: f * 1.1 + t * 0.7,
        });
      }

      const stamens: StamenEntry[] = [];
      const yawOffsets = [-0.62, -0.18, 0.24, 0.64];
      const pitchOffsets = [0.34, -0.22, 0.14, -0.34];
      for (let s = 0; s < stamenGeos.length; s += 1) {
        const stamen = new THREE.Mesh(stamenGeos[s], stamenMat);
        stamen.position.set((s - 1.5) * 0.016, 0.03, 0.01);
        stamen.morphTargetInfluences = [0];

        const stamenOutline = new THREE.Mesh(stamenGeos[s], stamenOutlineMat);
        stamenOutline.morphTargetInfluences = stamen.morphTargetInfluences;
        stamen.add(stamenOutline);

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

    // Tightly localized crimson glow on the Hero Flower head only (never washes the forest)
    const umbelLight = new THREE.PointLight(0xff2e3d, 0.4, 2.2, 1.8);
    umbelLight.position.set(0, 0.25, 0.15);
    umbel.add(umbelLight);
    this.umbelLight = umbelLight;
  }

  private buildLighting(scene: THREE.Scene): void {
    // Warm golden-amber sunset key light aligned with diagonal upper-right canopy shafts
    // so trunks, canopy leaves, and hero flower catch clear rim & directional highlights.
    const sunsetKey = new THREE.DirectionalLight(0xffdcb8, 2.55);
    sunsetKey.position.set(5.4, 6.2, 3.0);
    scene.add(sunsetKey);

    // Cool twilight slate-blue rim light carving dark tree trunks & foliage silhouettes
    const twilightRim = new THREE.DirectionalLight(0xc4d8ff, 2.15);
    twilightRim.position.set(-3.6, 4.4, -5.2);
    scene.add(twilightRim);

    // Subtle cool-neutral bounce illuminating tepal undersides without brightening shadow floor
    const flowerFill = new THREE.DirectionalLight(0xd2dae8, 0.52);
    flowerFill.position.set(1.5, -1.6, 4.4);
    scene.add(flowerFill);

    // Kept low so shadowed forest floor drops cleanly to dark negative space outside ray pools
    const hemi = new THREE.HemisphereLight(0x3a4966, 0x0d1c0c, 0.55);
    scene.add(hemi);

    const ambient = new THREE.AmbientLight(0x161f18, 0.42);
    scene.add(ambient);
  }

  update(dt: number, progress: number, elapsed: number): void {
    const state = computeBloomState(progress);
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);

    this.windUniforms.uTime.value = elapsed;
    this.gardenUniforms.uTime.value = elapsed;
    this.gardenUniforms.uStemGrow.value = 0.28 + 0.72 * state.stemGrow;
    this.gardenUniforms.uGardenBloom.value =
      0.15 + 0.85 * smoothstep(0.18, 0.92, progress);

    for (const mat of this.lightShaftMaterials) {
      mat.uniforms.uTime.value = elapsed;
    }

    // Gentle breeze gust signal (multi-harmonic natural cadence)
    const gust =
      Math.sin(elapsed * 0.65) * 0.58 +
      Math.sin(elapsed * 1.42 + 1.2) * 0.28 +
      Math.sin(elapsed * 0.29 + 2.5) * 0.14;

    // Update sparse floating warm-amber dust motes drifting through the sunset rays
    if (this.dustMesh) {
      for (let i = 0; i < this.dustMotes.length; i += 1) {
        const mote = this.dustMotes[i];
        mote.x += (mote.speedX + gust * 0.03) * clampedDt;
        mote.y +=
          (mote.speedY + Math.sin(elapsed * 0.85 + mote.phase) * 0.024) *
          clampedDt;

        if (mote.x < -2.6) mote.x = 4.2;
        if (mote.x > 4.2) mote.x = -2.6;
        if (mote.y > 2.9) mote.y = -2.0;
        if (mote.y < -2.0) mote.y = 2.9;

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

    // Hero stalk growth from base to apex (automatically clips outline shell via shared geometry)
    const activeSegments = Math.max(
      2,
      Math.round(state.stemGrow * STEM_TUBULAR_SEGMENTS),
    );
    const indicesPerSegment = STEM_RADIAL_SEGMENTS * 6;
    this.stemGeometry.setDrawRange(0, activeSegments * indicesPerSegment);

    const tipT = activeSegments / STEM_TUBULAR_SEGMENTS;
    const tipPoint = this.stemCurve.getPointAt(tipT);
    const tipTangent = this.stemCurve.getTangentAt(tipT);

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

    for (let i = 0; i < this.spathes.length; i += 1) {
      const spathe = this.spathes[i];
      const flutter = Math.sin(elapsed * 1.2 + i * 2.1) * 0.025 * state.spathePeel;
      spathe.rotation.x = 0.08 + state.spathePeel * 1.85 + flutter;
    }

    const gustAmp = 0.55 + 0.45 * Math.abs(gust);
    for (const floret of this.florets) {
      const localSpread = smoothstep(floret.stagger, 1.0, state.floretSpread);
      const floretBreeze =
        Math.sin(elapsed * 1.15 + floret.baseYaw) *
        0.028 *
        gustAmp *
        localSpread;
      floret.group.rotation.x =
        0.1 + localSpread * floret.targetTilt + floretBreeze;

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
          Math.sin(elapsed * 1.85 + stamen.phase) *
          0.045 *
          gustAmp *
          localUnfurl;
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
      this.umbelLight.intensity = 0.35 + state.radiance * 1.85;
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
