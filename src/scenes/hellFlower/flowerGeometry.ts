import * as THREE from 'three';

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
    const nx = normals[i];
    const ny = normals[i + 1];
    const nz = normals[i + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[i] = nx / len;
    normals[i + 1] = ny / len;
    normals[i + 2] = nz / len;
  }

  return normals;
}

/**
 * Creates the graceful, slightly arched stalk curve for Lycoris radiata
 * rooted at (0, 0, 0) in stemPivotGroup (which sits at the bottom of the frame).
 */
export function createLycorisStemCurve(): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(-0.07, 0.78, 0.04),
    new THREE.Vector3(0.04, 1.56, -0.02),
    new THREE.Vector3(0.11, 2.34, 0.05),
  ]);
}

/**
 * Builds the smooth, thornless olive-green stalk of Lycoris radiata.
 * Emits indices ring-by-ring so `setDrawRange` grows the stalk from base to apex.
 */
export function createLycorisStemGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments = 56,
  radialSegments = 10,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#21401c');
  const midCol = new THREE.Color('#3f6c2a');
  const topCol = new THREE.Color('#648c38');
  const tempCol = new THREE.Color();

  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    curve.getPointAt(t, point);

    const N = frames.normals[i];
    const B = frames.binormals[i];

    let radius = 0.088 * (1 - 0.32 * t);
    if (t > 0.93) {
      const flare = (t - 0.93) / 0.07;
      radius += 0.036 * flare * flare;
    }

    if (t < 0.6) {
      tempCol.copy(baseCol).lerp(midCol, t / 0.6);
    } else {
      tempCol.copy(midCol).lerp(topCol, (t - 0.6) / 0.4);
    }

    for (let j = 0; j <= radialSegments; j += 1) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(angle);
      const cos = -Math.cos(angle);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.copy(point).addScaledVector(normal, radius);
      positions.push(vertex.x, vertex.y, vertex.z);
      colors.push(tempCol.r, tempCol.g, tempCol.b);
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
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Creates a slender papery pale-olive/tan spathe bract beneath the umbel. */
export function createSpatheBractGeometry(): THREE.BufferGeometry {
  const uSegs = 6;
  const vSegs = 12;
  const length = 0.62;
  const maxWidth = 0.16;

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#6b7a42');
  const tipCol = new THREE.Color('#a89b6e');
  const col = new THREE.Color();

  for (let iv = 0; iv <= vSegs; iv += 1) {
    const v = iv / vSegs;
    const halfWidth = maxWidth * 0.5 * Math.sin(Math.pow(v, 0.65) * Math.PI);
    col.copy(baseCol).lerp(tipCol, v);

    for (let iu = 0; iu <= uSegs; iu += 1) {
      const u = (iu / uSegs) * 2 - 1;
      const x = u * halfWidth;
      const y = v * length;
      const z = 0.045 * (1 - u * u) * Math.sin(v * Math.PI);
      positions.push(x, y, z);
      colors.push(col.r, col.g, col.b);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv += 1) {
    for (let iu = 0; iu < uSegs; iu += 1) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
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
 * Creates a narrow Lycoris radiata tepal ribbon with morphTarget 0:
 * - morph = 0 (closed bud): tight upright cupped crimson finger petal
 * - morph = 1 (open bloom): dramatic backward-curled ribbon with wavy ruffled margins
 */
export function createLycorisTepalGeometry(
  length = 0.64,
  maxWidth = 0.088,
  curlRadians = 4.75,
): THREE.BufferGeometry {
  const uSegs = 6;
  const vSegs = 22;

  const basePositions: number[] = [];
  const openPositions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#700614');
  const midCol = new THREE.Color('#de1426');
  const rimCol = new THREE.Color('#ff4252');
  const c = new THREE.Color();

  // Integrate curled centerline for open state
  const openY: number[] = [0];
  const openZ: number[] = [0];
  const openTheta: number[] = [0];
  const stepLen = (length * 1.12) / vSegs;

  for (let iv = 1; iv <= vSegs; iv += 1) {
    const vMid = (iv - 0.5) / vSegs;
    const theta = curlRadians * Math.pow(vMid, 1.04);
    openY.push(openY[iv - 1] + Math.cos(theta) * stepLen);
    openZ.push(openZ[iv - 1] + Math.sin(theta) * stepLen);
    openTheta.push(curlRadians * Math.pow(iv / vSegs, 1.04));
  }

  for (let iv = 0; iv <= vSegs; iv += 1) {
    const v = iv / vSegs;
    const belly = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const halfWidth = maxWidth * 0.5 * (0.18 + 0.82 * belly);

    // Closed bud profile
    const closedY = v * (length * 0.88);
    const closedCup = 0.042 * Math.sin(v * Math.PI);

    // Open ruffled ribbon profile
    const cy = openY[iv];
    const cz = openZ[iv];
    const theta = openTheta[iv];
    const ny = -Math.sin(theta);
    const nz = Math.cos(theta);
    const openBell = Math.sin(v * Math.PI);

    for (let iu = 0; iu <= uSegs; iu += 1) {
      const u = (iu / uSegs) * 2 - 1;

      // Closed vertex
      basePositions.push(
        u * halfWidth * 0.72,
        closedY,
        closedCup * (1 - u * u * 1.2),
      );

      // Open vertex: wider + wavy ruffled edges along margins
      const ruffle =
        Math.sin(v * Math.PI * 6.5 + (u > 0 ? 0.35 : -0.35)) *
        Math.abs(u) *
        0.056 *
        openBell;
      const cup = 0.025 * (1 - u * u) * openBell;
      const normalOffset = ruffle + cup;

      openPositions.push(
        u * halfWidth * (1 + 0.16 * openBell),
        cy + ny * normalOffset,
        cz + nz * normalOffset,
      );

      c.copy(baseCol).lerp(midCol, Math.pow(v, 0.75));
      c.lerp(rimCol, Math.pow(Math.abs(u), 1.8) * 0.55 * (0.4 + 0.6 * v));
      colors.push(c.r, c.g, c.b);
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

  const baseNormals = computeSmoothNormals(basePositions, indices);
  const openNormals = computeSmoothNormals(openPositions, indices);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(basePositions, 3),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(baseNormals, 3),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);

  geometry.morphAttributes.position = [
    new THREE.Float32BufferAttribute(openPositions, 3),
  ];
  geometry.morphAttributes.normal = [
    new THREE.Float32BufferAttribute(openNormals, 3),
  ];

  return geometry;
}

/**
 * Creates a long sweeping Lycoris radiata stamen with an integrated pale-gold anther tip
 * and morphTarget 0:
 * - morph = 0 (closed bud): short straight filament tucked inside the bud
 * - morph = 1 (open bloom): dramatic outward arc dipping gently then sweeping skyward (-Z in floret space)
 */
export function createLycorisStamenGeometry(
  reach = 1.9,
  upSweep = 1.05,
  fanX = 0.0,
): THREE.BufferGeometry {
  const tubularSegments = 24;
  const radialSegments = 6;

  const closedCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(fanX * 0.03, 0.14, 0),
    new THREE.Vector3(fanX * 0.05, 0.28, 0),
    new THREE.Vector3(fanX * 0.06, 0.42, 0),
  ]);

  // Inside floretGroup (rotated ~1.35 rad around X), +Y is outward and -Z is world UP
  const openCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(fanX * 0.22, reach * 0.38, 0.28),
    new THREE.Vector3(fanX * 0.68, reach * 0.78, -upSweep * 0.08),
    new THREE.Vector3(fanX, reach, -upSweep),
  ]);

  const closedFrames = closedCurve.computeFrenetFrames(tubularSegments, false);
  const openFrames = openCurve.computeFrenetFrames(tubularSegments, false);

  const basePositions: number[] = [];
  const openPositions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseCol = new THREE.Color('#a30d1e');
  const midCol = new THREE.Color('#f22436');
  const tipCol = new THREE.Color('#fff2b8');
  const tempCol = new THREE.Color();

  const pClosed = new THREE.Vector3();
  const pOpen = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const vPos = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    closedCurve.getPointAt(t, pClosed);
    openCurve.getPointAt(t, pOpen);

    // Hair-thin filament so ASCII cells resolve 1-char-wide curved whiskers with clear gaps,
    // swelling cleanly at the very tip for the pale-gold anther dot.
    let radius = 0.0082 * (1 - 0.35 * t);
    if (t >= 0.89 && t < 1.0) {
      const bulb = Math.sin(((t - 0.89) / 0.11) * Math.PI);
      radius += 0.028 * bulb;
    } else if (t === 1.0) {
      radius = 0.004;
    }

    if (t < 0.86) {
      tempCol.copy(baseCol).lerp(midCol, t / 0.86);
    } else {
      tempCol.copy(midCol).lerp(tipCol, (t - 0.86) / 0.14);
    }

    for (let j = 0; j <= radialSegments; j += 1) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(angle);
      const cos = -Math.cos(angle);

      normal.x = cos * closedFrames.normals[i].x + sin * closedFrames.binormals[i].x;
      normal.y = cos * closedFrames.normals[i].y + sin * closedFrames.binormals[i].y;
      normal.z = cos * closedFrames.normals[i].z + sin * closedFrames.binormals[i].z;
      vPos.copy(pClosed).addScaledVector(normal, radius * 0.75);
      basePositions.push(vPos.x, vPos.y, vPos.z);

      normal.x = cos * openFrames.normals[i].x + sin * openFrames.binormals[i].x;
      normal.y = cos * openFrames.normals[i].y + sin * openFrames.binormals[i].y;
      normal.z = cos * openFrames.normals[i].z + sin * openFrames.binormals[i].z;
      vPos.copy(pOpen).addScaledVector(normal, radius);
      openPositions.push(vPos.x, vPos.y, vPos.z);

      colors.push(tempCol.r, tempCol.g, tempCol.b);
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

  const baseNormals = computeSmoothNormals(basePositions, indices);
  const openNormals = computeSmoothNormals(openPositions, indices);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(basePositions, 3),
  );
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(baseNormals, 3),
  );
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);

  geometry.morphAttributes.position = [
    new THREE.Float32BufferAttribute(openPositions, 3),
  ];
  geometry.morphAttributes.normal = [
    new THREE.Float32BufferAttribute(openNormals, 3),
  ];

  return geometry;
}

/**
 * Creates a soft volumetric ShaderMaterial for dim cool-white background light shafts
 * entering behind the flower to separate it cinematically from the dark void.
 */
export function createLightBeamMaterial(
  phaseOffset: number,
  baseOpacity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phaseOffset },
      uOpacity: { value: baseOpacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform float uTime;
      uniform float uPhase;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Soft Gaussian-like horizontal edge falloff
        float horiz = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265), 2.6);
        // Gentle vertical fade at both top and bottom so plane edges never show
        float vertTop = smoothstep(1.0, 0.72, vUv.y);
        float vertBottom = smoothstep(0.0, 0.42, vUv.y);
        float drift = 0.86 + 0.14 * sin(uTime * 0.42 + vUv.x * 3.5 + uPhase);

        float alpha = horiz * vertTop * vertBottom * drift * uOpacity;
        vec3 dimWhite = vec3(0.84, 0.89, 0.96);
        gl_FragColor = vec4(dimWhite * alpha, alpha);
      }
    `,
  });
}
