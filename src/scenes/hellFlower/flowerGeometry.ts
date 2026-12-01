import * as THREE from 'three';

export interface PetalGeometryOptions {
  readonly length: number;
  readonly maxWidth: number;
  readonly cupDepth: number;
  readonly arch: number;
  readonly tipCurl: number;
  readonly baseColor: THREE.Color;
  readonly tipColor: THREE.Color;
  readonly rimColor: THREE.Color;
}

/** Creates the sinuous S-curve for the thorny infernal flower stem. */
export function createStemCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -2.15, 0.0),
    new THREE.Vector3(-0.22, -1.42, 0.14),
    new THREE.Vector3(0.23, -0.65, -0.15),
    new THREE.Vector3(-0.09, 0.02, 0.09),
    new THREE.Vector3(0.0, 0.45, 0.0),
  ]);
}

/**
 * Builds a tapered stem BufferGeometry whose index buffer is emitted segment-by-segment
 * so `geometry.setDrawRange` grows the stem cleanly from bottom to top.
 */
export function createTaperedStemGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments = 64,
  radialSegments = 12,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#21070a');
  const midCol = new THREE.Color('#4a0c12');
  const neckCol = new THREE.Color('#731518');
  const tempCol = new THREE.Color();

  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    curve.getPointAt(t, point);

    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Smooth taper from base -> slender neck -> slight receptacle flare at top
    let radius = 0.125 * (1 - 0.46 * t);
    if (t > 0.9) {
      const flare = (t - 0.9) / 0.1;
      radius += 0.075 * flare * flare;
    }

    if (t < 0.65) {
      tempCol.copy(baseCol).lerp(midCol, t / 0.65);
    } else {
      tempCol.copy(midCol).lerp(neckCol, (t - 0.65) / 0.35);
    }

    for (let j = 0; j <= radialSegments; j += 1) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      // Subtle organic longitudinal ribbing
      const rib = 1 + 0.08 * Math.sin(v * 5 + t * 10);
      const r = radius * rib;

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.copy(point).addScaledVector(normal, r);
      positions.push(vertex.x, vertex.y, vertex.z);
      colors.push(tempCol.r, tempCol.g, tempCol.b);
      uvs.push(j / radialSegments, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Creates a curved gothic thorn anchored at its base along +Z. */
export function createThornGeometry(): THREE.BufferGeometry {
  const rings = 10;
  const radial = 8;
  const length = 0.24;
  const baseRadius = 0.048;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const darkBase = new THREE.Color('#2a080b');
  const sharpTip = new THREE.Color('#a31d21');
  const col = new THREE.Color();

  for (let i = 0; i <= rings; i += 1) {
    const t = i / rings;
    const radius = baseRadius * Math.pow(1 - t, 1.35);
    const zCenter = t * length;
    const yHook = -0.075 * t * t;

    col.copy(darkBase).lerp(sharpTip, t);

    for (let j = 0; j <= radial; j += 1) {
      const angle = (j / radial) * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const y = yHook + Math.sin(angle) * radius;
      positions.push(x, y, zCenter);
      colors.push(col.r, col.g, col.b);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Creates a sculpted flame-like petal anchored at (0, 0, 0), growing upward along +Y
 * with convex outer back (+Z) and concave inner bowl (-Z) for rich 3D lighting.
 */
export function createPetalGeometry(
  opts: PetalGeometryOptions,
): THREE.BufferGeometry {
  const uSegs = 12;
  const vSegs = 22;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const c = new THREE.Color();

  for (let iv = 0; iv <= vSegs; iv += 1) {
    const v = iv / vSegs;

    // Flame silhouette: slender base, full belly around v=0.38, sharp flame tip
    const belly = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const wave = 1 + 0.065 * Math.sin(v * Math.PI * 3.0) * (1 - v);
    const halfWidth = opts.maxWidth * 0.5 * (0.14 + 0.86 * belly) * wave * (1 - 0.12 * v * v);

    const archOffset = opts.arch * Math.sin(v * Math.PI);
    const tipCurlOffset =
      v > 0.65 ? opts.tipCurl * Math.pow((v - 0.65) / 0.35, 1.8) : 0;

    for (let iu = 0; iu <= uSegs; iu += 1) {
      const uNorm = iu / uSegs; // 0..1
      const u = uNorm * 2 - 1; // -1..1

      const x = u * halfWidth;
      const y = v * opts.length - Math.abs(u) * 0.04 * opts.length * v;

      // Center bulges toward +Z while edges wrap gently toward -Z (inner bowl)
      const cup = opts.cupDepth * (1 - u * u * 1.15) * Math.sin(v * Math.PI);
      const midrib = 0.025 * Math.exp(-u * u * 18) * (1 - v * 0.5);
      const z = cup - archOffset + tipCurlOffset + midrib;

      positions.push(x, y, z);

      c.copy(opts.baseColor).lerp(opts.tipColor, Math.pow(v, 0.85));
      const edgeFactor = Math.pow(Math.abs(u), 2.2) * 0.55;
      c.lerp(opts.rimColor, edgeFactor * (0.4 + 0.6 * v));
      colors.push(c.r, c.g, c.b);
      uvs.push(uNorm, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv += 1) {
    for (let iu = 0; iu < uSegs; iu += 1) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const cIdx = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      indices.push(a, d, b);
      indices.push(b, d, cIdx);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Creates a sharp dark sepal leaf for the calyx. */
export function createSepalGeometry(): THREE.BufferGeometry {
  return createPetalGeometry({
    length: 0.92,
    maxWidth: 0.24,
    cupDepth: 0.08,
    arch: 0.04,
    tipCurl: 0.22,
    baseColor: new THREE.Color('#240609'),
    tipColor: new THREE.Color('#6b0f18'),
    rimColor: new THREE.Color('#8f1820'),
  });
}

/** Creates an organic faceted glowing core pistil. */
export function createCorePistilGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.22, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const ridge = 1 + 0.14 * Math.sin(angle * 6) + 0.08 * Math.cos(y * 12);
    pos.setXYZ(i, x * ridge * 0.92, y * 1.35 + 0.14, z * ridge * 0.92);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Creates a slender curved stamen filament topped with an anther bulb. */
export function createStamenFilamentGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.22, 0.08),
    new THREE.Vector3(0, 0.44, 0.02),
    new THREE.Vector3(0, 0.56, -0.04),
  ]);
  return new THREE.TubeGeometry(curve, 12, 0.016, 6, false);
}
