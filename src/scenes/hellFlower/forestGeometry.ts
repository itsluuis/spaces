import * as THREE from 'three';

export interface ForestWindUniforms {
  uTime: { value: number };
}

export interface GardenAnimationUniforms {
  uTime: { value: number };
  uStemGrow: { value: number };
  uGardenBloom: { value: number };
}

const GARDEN_STEM_TIP = new THREE.Vector3(0.05, 1.98, 0.03);

function appendGeometry(
  targetPositions: number[],
  targetOpenPositions: number[] | null,
  targetNormals: number[],
  targetOpenNormals: number[] | null,
  targetColors: number[],
  targetIndices: number[],
  positions: number[],
  openPositions: number[] | null,
  normals: number[],
  openNormals: number[] | null,
  colors: number[],
  indices: number[],
): void {
  const vertexOffset = targetPositions.length / 3;
  targetPositions.push(...positions);
  targetNormals.push(...normals);
  targetColors.push(...colors);
  if (targetOpenPositions && openPositions) {
    targetOpenPositions.push(...openPositions);
  }
  if (targetOpenNormals && openNormals) {
    targetOpenNormals.push(...openNormals);
  }
  for (let i = 0; i < indices.length; i += 1) {
    targetIndices.push(indices[i] + vertexOffset);
  }
}

function computeSmoothNormals(
  positions: readonly number[],
  indices: readonly number[],
): Float32Array {
  const normals = new Float32Array(positions.length);
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3;
    const ib = indices[i + 1] * 3;
    const ic = indices[i + 2] * 3;

    vA.set(positions[ia], positions[ia + 1], positions[ia + 2]);
    vB.set(positions[ib], positions[ib + 1], positions[ib + 2]);
    vC.set(positions[ic], positions[ic + 1], positions[ic + 2]);

    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab);

    normals[ia] += cb.x;
    normals[ia + 1] += cb.y;
    normals[ia + 2] += cb.z;

    normals[ib] += cb.x;
    normals[ib + 1] += cb.y;
    normals[ib + 2] += cb.z;

    normals[ic] += cb.x;
    normals[ic + 1] += cb.y;
    normals[ic + 2] += cb.z;
  }

  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= len;
    normals[i + 1] /= len;
    normals[i + 2] /= len;
  }
  return normals;
}

/**
 * Deterministic height of the undulating mossy forest floor.
 * Forms a gentle flat clearing around (0, 0) for the Hero Lycoris at y = -2.25
 * and rolls softly into mossy hills and garden terraces around it.
 */
export function getFloorHeight(x: number, z: number): number {
  const distFromHero = Math.hypot(x, z);
  const clearingMask = Math.min(1, Math.max(0, (distFromHero - 0.85) / 2.2));
  const undulation =
    Math.sin(x * 0.42 + 0.5) * Math.cos(z * 0.38 - 0.3) * 0.34 +
    Math.sin(x * 0.85 - z * 0.62) * 0.14 +
    Math.cos(x * 0.22 + z * 0.25) * 0.22;
  const backRise = Math.max(0, -z - 2.0) * 0.085;
  const sideBowl = Math.max(0, distFromHero - 6.5) * 0.04;
  return -2.25 + (undulation + backRise + sideBowl) * clearingMask;
}

/**
 * Builds the undulating mossy 3D forest floor with twilight moss/earth vertex colors
 * and faint warm sunset-dapple pools beneath the diagonal god-rays.
 */
export function createForestFloorGeometry(): THREE.BufferGeometry {
  const size = 44;
  const segs = 64;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const deepHumus = new THREE.Color('#040604');
  const darkMoss = new THREE.Color('#081408');
  const lushMoss = new THREE.Color('#183615');
  const duskPool = new THREE.Color('#5c2e16');
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getFloorHeight(x, z);
    pos.setY(i, y);

    const mossNoise =
      0.5 + 0.5 * Math.sin(x * 0.68 + 0.9) * Math.cos(z * 0.72 - 0.4);
    col.copy(deepHumus).lerp(darkMoss, 0.35 + 0.65 * mossNoise);

    const moundHighlight = Math.min(1, Math.max(0, (y + 2.25) * 1.4 + 0.25));
    col.lerp(lushMoss, moundHighlight * 0.42 * mossNoise);

    // Warm sunset ray pools landing near the hero clearing and midground garden,
    // leaving deep dark forest shadow everywhere outside the beam pools.
    const rayPoolHero = Math.exp(-((x - 0.15) * (x - 0.15) * 0.45 + (z - 0.05) * (z - 0.05) * 0.45));
    const rayPoolGarden = Math.exp(-((x - 2.05) * (x - 2.05) * 0.32 + (z + 2.15) * (z + 2.15) * 0.32));
    const rayPoolMid = Math.exp(-((x - 0.65) * (x - 0.65) * 0.38 + (z + 2.8) * (z + 2.8) * 0.38));
    const warmFactor = Math.min(1, rayPoolHero * 0.65 + rayPoolGarden * 0.6 + rayPoolMid * 0.45);
    col.lerp(duskPool, warmFactor * 0.62);

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single lightweight tuft of 6 curved forest grass / fern blades
 * for instanced rendering across the mossy floor.
 */
export function createForestGrassGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#0c1e0c');
  const tipCol = new THREE.Color('#346324');
  const c = new THREE.Color();

  const bladeCount = 6;
  const segs = 4;

  for (let b = 0; b < bladeCount; b += 1) {
    const yaw = (b / bladeCount) * Math.PI * 2 + (b % 2) * 0.25;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const height = 0.36 + (b % 3) * 0.13;
    const lean = 0.16 + (b % 2) * 0.11;
    const baseWidth = 0.042;
    const offsetR = 0.03 + (b % 2) * 0.03;

    const startIdx = positions.length / 3;
    for (let s = 0; s <= segs; s += 1) {
      const t = s / segs;
      const w = baseWidth * (1 - t * 0.92);
      const rDist = offsetR + lean * t * t;
      const y = height * t * (1 - 0.14 * t);

      const cx = cosY * rDist;
      const cz = sinY * rDist;
      // Tangent perpendicular to radial direction
      const tx = -sinY * w;
      const tz = cosY * w;

      c.copy(baseCol).lerp(tipCol, t);

      positions.push(cx - tx, y, cz - tz);
      colors.push(c.r, c.g, c.b);

      positions.push(cx + tx, y, cz + tz);
      colors.push(c.r, c.g, c.b);
    }

    for (let s = 0; s < segs; s += 1) {
      const i0 = startIdx + s * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      indices.push(i0, i2, i1);
      indices.push(i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an organic tapered dark forest tree trunk with root flare and subtle bend.
 */
export function createTreeTrunkGeometry(): THREE.BufferGeometry {
  const height = 9.5;
  const tubularSegs = 14;
  const radialSegs = 8;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.14, height * 0.34, -0.06),
    new THREE.Vector3(-0.08, height * 0.68, 0.1),
    new THREE.Vector3(0.08, height, -0.04),
  ]);
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const rootCol = new THREE.Color('#261b17');
  const barkCol = new THREE.Color('#3e2d26');
  const upperCol = new THREE.Color('#573e33');
  const c = new THREE.Color();

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i += 1) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);

    const flare = t < 0.14 ? (1 - t / 0.14) * 0.24 : 0;
    const radius = 0.38 * (1 - 0.56 * t) + flare;

    c.copy(rootCol).lerp(barkCol, Math.min(1, t * 2.2));
    if (t > 0.55) {
      c.lerp(upperCol, (t - 0.55) / 0.45);
    }

    for (let j = 0; j <= radialSegs; j += 1) {
      const angle = (j / radialSegs) * Math.PI * 2;
      const barkRidge = 1 + 0.08 * Math.sin(angle * 4 + t * 6);
      const cos = -Math.cos(angle);
      const sin = Math.sin(angle);

      n.set(
        cos * frames.normals[i].x + sin * frames.binormals[i].x,
        cos * frames.normals[i].y + sin * frames.binormals[i].y,
        cos * frames.normals[i].z + sin * frames.binormals[i].z,
      ).normalize();

      v.copy(p).addScaledVector(n, radius * barkRidge);
      positions.push(v.x, v.y, v.z);
      colors.push(c.r, c.g, c.b);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const cIdx = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, cIdx, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a gnarled upper forest branch extending from trunk toward canopy.
 */
export function createTreeBranchGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.045, 0.14, 3.2, 6, 4);
  geo.translate(0, 1.6, 0);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color('#3d2c25');

  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const t = y / 3.2;
    pos.setX(i, pos.getX(i) + Math.sin(t * Math.PI) * 0.24);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an overhead canopy foliage cluster composed of layered angled leaf sprays
 * so sunset shafts visibly break between clusters.
 */
export function createCanopyClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const innerCol = new THREE.Color('#0c1f0e');
  const midCol = new THREE.Color('#1e421d');
  const duskRimCol = new THREE.Color('#6e4824');
  const c = new THREE.Color();

  const leafCount = 7;
  for (let l = 0; l < leafCount; l += 1) {
    const yaw = (l / leafCount) * Math.PI * 2;
    const pitch = 0.25 + (l % 3) * 0.22;
    const len = 1.25 + (l % 2) * 0.35;
    const wid = 0.46 + (l % 3) * 0.08;

    const rot = new THREE.Euler(pitch, yaw, (l % 2 === 0 ? 1 : -1) * 0.18);
    const q = new THREE.Quaternion().setFromEuler(rot);

    const localVerts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-wid, len * 0.35, 0.08),
      new THREE.Vector3(wid, len * 0.35, 0.08),
      new THREE.Vector3(-wid * 0.72, len * 0.72, -0.05),
      new THREE.Vector3(wid * 0.72, len * 0.72, -0.05),
      new THREE.Vector3(0, len, -0.14),
    ];
    const vertT = [0, 0.35, 0.35, 0.72, 0.72, 1.0];

    const startIdx = positions.length / 3;
    for (let k = 0; k < localVerts.length; k += 1) {
      const v = localVerts[k].applyQuaternion(q);
      positions.push(v.x, v.y, v.z);
      c.copy(innerCol).lerp(midCol, vertT[k]);
      if (vertT[k] > 0.65) {
        c.lerp(duskRimCol, (vertT[k] - 0.65) * 1.15);
      }
      colors.push(c.r, c.g, c.b);
    }

    indices.push(
      startIdx + 0, startIdx + 1, startIdx + 2,
      startIdx + 1, startIdx + 3, startIdx + 2,
      startIdx + 2, startIdx + 3, startIdx + 4,
      startIdx + 3, startIdx + 5, startIdx + 4,
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the shared stalk geometry for the 16-22 surrounding garden Lycoris flowers.
 */
export function createGardenStemGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.04, 0.68, 0.03),
    new THREE.Vector3(0.02, 1.36, -0.02),
    GARDEN_STEM_TIP.clone(),
  ]);

  const tubularSegs = 16;
  const radialSegs = 6;
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#22451d');
  const topCol = new THREE.Color('#4d7a34');
  const c = new THREE.Color();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i += 1) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    const radius = 0.058 * (1 - 0.34 * t);
    c.copy(baseCol).lerp(topCol, t);

    for (let j = 0; j <= radialSegs; j += 1) {
      const angle = (j / radialSegs) * Math.PI * 2;
      const cos = -Math.cos(angle);
      const sin = Math.sin(angle);
      n.set(
        cos * frames.normals[i].x + sin * frames.binormals[i].x,
        cos * frames.normals[i].y + sin * frames.binormals[i].y,
        cos * frames.normals[i].z + sin * frames.binormals[i].z,
      ).normalize();
      v.copy(p).addScaledVector(n, radius);
      positions.push(v.x, v.y, v.z);
      colors.push(c.r, c.g, c.b);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const cIdx = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, cIdx, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the merged radial umbel of curled crimson tepals for instanced garden
 * Lycoris radiata flowers, centered at GARDEN_STEM_TIP with `aOpenPos` bloom target.
 */
export function createGardenTepalCrownGeometry(): THREE.BufferGeometry {
  const closedPositions: number[] = [];
  const openPositions: number[] = [];
  const closedNormals: number[] = [];
  const openNormals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#6b0a1b');
  const tipCol = new THREE.Color('#d62438');
  const c = new THREE.Color();

  const florets = 5;
  const tepalsPerFloret = 4;
  const vSegs = 6;
  const length = 0.44;
  const maxWidth = 0.072;

  const vClosed = new THREE.Vector3();
  const vOpen = new THREE.Vector3();
  const qFloretClosed = new THREE.Quaternion();
  const qFloretOpen = new THREE.Quaternion();
  const qTepal = new THREE.Quaternion();

  for (let f = 0; f < florets; f += 1) {
    const yaw = (f / florets) * Math.PI * 2;
    qFloretClosed.setFromEuler(new THREE.Euler(0.14, yaw, 0, 'YXZ'));
    qFloretOpen.setFromEuler(new THREE.Euler(1.18, yaw, 0, 'YXZ'));

    for (let t = 0; t < tepalsPerFloret; t += 1) {
      const tYaw = (t / tepalsPerFloret) * Math.PI * 2 + 0.25;
      qTepal.setFromEuler(new THREE.Euler(0.28, tYaw, 0, 'YXZ'));

      const subClosed: number[] = [];
      const subOpen: number[] = [];
      const subCols: number[] = [];
      const subIdx: number[] = [];

      for (let iv = 0; iv <= vSegs; iv += 1) {
        const v = iv / vSegs;
        const w = maxWidth * 0.5 * Math.sin(Math.pow(v, 0.7) * Math.PI);
        const theta = 3.8 * v;
        const openY = Math.sin(theta) * (length * 0.34) + v * length * 0.38;
        const openZ = (1 - Math.cos(theta)) * (length * 0.26);

        c.copy(baseCol).lerp(tipCol, v);

        for (let side = -1; side <= 1; side += 2) {
          vClosed
            .set(side * w * 0.55, v * length * 0.72, 0.025)
            .applyQuaternion(qTepal)
            .applyQuaternion(qFloretClosed)
            .add(GARDEN_STEM_TIP);
          subClosed.push(vClosed.x, vClosed.y, vClosed.z);

          vOpen
            .set(side * w, openY, 0.03 + openZ)
            .applyQuaternion(qTepal)
            .applyQuaternion(qFloretOpen)
            .add(GARDEN_STEM_TIP);
          subOpen.push(vOpen.x, vOpen.y, vOpen.z);

          subCols.push(c.r, c.g, c.b);
        }
      }

      for (let iv = 0; iv < vSegs; iv += 1) {
        const a = iv * 2;
        const b = a + 1;
        const cIdx = a + 2;
        const d = a + 3;
        subIdx.push(a, cIdx, b, b, cIdx, d);
      }

      const nClosed = computeSmoothNormals(subClosed, subIdx);
      const nOpen = computeSmoothNormals(subOpen, subIdx);

      appendGeometry(
        closedPositions,
        openPositions,
        closedNormals,
        openNormals,
        colors,
        indices,
        subClosed,
        subOpen,
        Array.from(nClosed),
        Array.from(nOpen),
        subCols,
        subIdx,
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(closedPositions, 3),
  );
  geo.setAttribute(
    'aOpenPos',
    new THREE.Float32BufferAttribute(openPositions, 3),
  );
  geo.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(closedNormals, 3),
  );
  geo.setAttribute(
    'aOpenNormal',
    new THREE.Float32BufferAttribute(openNormals, 3),
  );
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds the merged sweeping upturned stamens with soft pale-gold anther tips
 * for instanced garden Lycoris flowers.
 */
export function createGardenStamenCrownGeometry(): THREE.BufferGeometry {
  const closedPositions: number[] = [];
  const openPositions: number[] = [];
  const closedNormals: number[] = [];
  const openNormals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#8c1628');
  const midCol = new THREE.Color('#d62e42');
  const tipCol = new THREE.Color('#edd085');
  const c = new THREE.Color();

  const florets = 5;
  const stamensPerFloret = 3;
  const segs = 7;

  const vClosed = new THREE.Vector3();
  const vOpen = new THREE.Vector3();
  const qFloretClosed = new THREE.Quaternion();
  const qFloretOpen = new THREE.Quaternion();

  for (let f = 0; f < florets; f += 1) {
    const yaw = (f / florets) * Math.PI * 2;
    qFloretClosed.setFromEuler(new THREE.Euler(0.14, yaw, 0, 'YXZ'));
    qFloretOpen.setFromEuler(new THREE.Euler(1.16, yaw, 0, 'YXZ'));

    for (let s = 0; s < stamensPerFloret; s += 1) {
      const fanX = (s - 1) * 0.34;
      const reach = 1.18 + (s % 2) * 0.16;
      const upSweep = 0.52 + (s === 1 ? 0.14 : 0);

      const closedCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.05, 0),
        new THREE.Vector3(fanX * 0.04, 0.24, 0),
        new THREE.Vector3(fanX * 0.06, 0.4, 0),
      ]);
      const openCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.06, 0),
        new THREE.Vector3(fanX * 0.32, reach * 0.42, 0.16),
        new THREE.Vector3(fanX * 0.72, reach * 0.8, -upSweep * 0.15),
        new THREE.Vector3(fanX, reach, -upSweep),
      ]);

      const subClosed: number[] = [];
      const subOpen: number[] = [];
      const subCols: number[] = [];
      const subIdx: number[] = [];

      const pC = new THREE.Vector3();
      const pO = new THREE.Vector3();

      for (let iv = 0; iv <= segs; iv += 1) {
        const t = iv / segs;
        closedCurve.getPointAt(t, pC);
        openCurve.getPointAt(t, pO);

        const halfW = t > 0.85 ? 0.014 : 0.0065;
        if (t < 0.82) {
          c.copy(baseCol).lerp(midCol, t / 0.82);
        } else {
          c.copy(midCol).lerp(tipCol, (t - 0.82) / 0.18);
        }

        for (let side = -1; side <= 1; side += 2) {
          vClosed
            .set(pC.x + side * halfW * 0.6, pC.y, pC.z)
            .applyQuaternion(qFloretClosed)
            .add(GARDEN_STEM_TIP);
          subClosed.push(vClosed.x, vClosed.y, vClosed.z);

          vOpen
            .set(pO.x + side * halfW, pO.y, pO.z)
            .applyQuaternion(qFloretOpen)
            .add(GARDEN_STEM_TIP);
          subOpen.push(vOpen.x, vOpen.y, vOpen.z);

          subCols.push(c.r, c.g, c.b);
        }
      }

      for (let iv = 0; iv < segs; iv += 1) {
        const a = iv * 2;
        const b = a + 1;
        const cIdx = a + 2;
        const d = a + 3;
        subIdx.push(a, cIdx, b, b, cIdx, d);
      }

      const nClosed = computeSmoothNormals(subClosed, subIdx);
      const nOpen = computeSmoothNormals(subOpen, subIdx);

      appendGeometry(
        closedPositions,
        openPositions,
        closedNormals,
        openNormals,
        colors,
        indices,
        subClosed,
        subOpen,
        Array.from(nClosed),
        Array.from(nOpen),
        subCols,
        subIdx,
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(closedPositions, 3),
  );
  geo.setAttribute(
    'aOpenPos',
    new THREE.Float32BufferAttribute(openPositions, 3),
  );
  geo.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(closedNormals, 3),
  );
  geo.setAttribute(
    'aOpenNormal',
    new THREE.Float32BufferAttribute(openNormals, 3),
  );
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Adds GPU wind sway to instanced forest foliage (grass/ferns, canopy clusters).
 */
export function applyWindSwayShader(
  material: THREE.MeshStandardMaterial,
  uniforms: ForestWindUniforms,
  swayAmplitude: number,
  heightScale = 1.0,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSwayAmp = { value: swayAmplitude };
    shader.uniforms.uHeightScale = { value: heightScale };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uSwayAmp;
        uniform float uHeightScale;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float instPhase = instanceMatrix[3][0] * 1.13 + instanceMatrix[3][2] * 0.87;
        #else
          float instPhase = 0.0;
        #endif
        float hNorm = clamp(transformed.y * uHeightScale, 0.0, 2.5);
        float sway = sin(uTime * 1.15 + instPhase) * 0.65 + sin(uTime * 2.1 + instPhase * 1.7) * 0.35;
        transformed.x += sway * uSwayAmp * hNorm * hNorm;
        transformed.z += cos(uTime * 0.85 + instPhase * 1.3) * uSwayAmp * 0.45 * hNorm * hNorm;`,
      );
  };
  material.customProgramCacheKey = () =>
    `forest-wind-${swayAmplitude}-${heightScale}`;
}

/**
 * Adds synchronized GPU bloom morphing + breeze sway for instanced garden
 * Lycoris radiata stems and crowns so crowns stay locked to their stalk tips.
 */
export function applyGardenBloomAndWindShader(
  material: THREE.MeshStandardMaterial,
  uniforms: GardenAnimationUniforms,
  isCrown: boolean,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uStemGrow = uniforms.uStemGrow;
    shader.uniforms.uGardenBloom = uniforms.uGardenBloom;
    shader.uniforms.uIsCrown = { value: isCrown ? 1.0 : 0.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uStemGrow;
        uniform float uGardenBloom;
        uniform float uIsCrown;
        ${isCrown ? 'attribute vec3 aOpenPos;\nattribute vec3 aOpenNormal;' : ''}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        ${
          isCrown
            ? 'objectNormal = normalize(mix(objectNormal, aOpenNormal, uGardenBloom));'
            : ''
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float gPhase = instanceMatrix[3][0] * 0.92 + instanceMatrix[3][2] * 1.27;
        #else
          float gPhase = 0.0;
        #endif
        vec3 stemTip = vec3(0.05, 1.98, 0.03);
        if (uIsCrown > 0.5) {
          ${isCrown ? 'vec3 morphedPos = mix(transformed, aOpenPos, uGardenBloom);' : 'vec3 morphedPos = transformed;'}
          vec3 crownOffset = morphedPos - stemTip;
          vec3 grownTip = vec3(stemTip.x, stemTip.y * uStemGrow, stemTip.z);
          transformed = grownTip + crownOffset * mix(0.68, 1.0, uGardenBloom);
        } else {
          transformed.y *= uStemGrow;
        }
        float hFactor = pow(max(transformed.y, 0.0) * 0.5, 1.35);
        float gust = sin(uTime * 0.72 + gPhase) * 0.62 + sin(uTime * 1.55 + gPhase * 1.4) * 0.38;
        transformed.x += gust * 0.095 * hFactor;
        transformed.z += cos(uTime * 0.54 + gPhase * 1.1) * 0.055 * hFactor;`,
      );
  };
  material.customProgramCacheKey = () => `garden-bloom-wind-${isCrown ? 1 : 0}`;
}
