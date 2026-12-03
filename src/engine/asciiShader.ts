import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uSceneTex;
  uniform sampler2D uAtlasTex;
  uniform vec2 uResolution;
  uniform vec2 uCellSize;
  uniform vec2 uAtlasGrid;
  uniform float uGlyphCount;
  uniform float uTime;

  varying vec2 vUv;

  void main() {
    vec2 gridCount = max(uResolution / uCellSize, vec2(1.0));
    vec2 cellCoord = floor(vUv * gridCount);
    vec2 cellCenterUv = (cellCoord + 0.5) / gridCount;
    vec2 localUv = fract(vUv * gridCount);

    // 3x3 sub-cell pooling keeps thin Lycoris radiata stamens continuous across cells
    // without bloating single-filament lines into thick bands.
    vec2 subStep = 0.24 / gridCount;
    vec3 avgColor = vec3(0.0);
    vec3 maxColor = vec3(0.0);
    for (int iy = -1; iy <= 1; iy++) {
      for (int ix = -1; ix <= 1; ix++) {
        vec2 tapUv = clamp(
          cellCenterUv + vec2(float(ix), float(iy)) * subStep,
          0.0,
          1.0
        );
        vec3 tap = texture2D(uSceneTex, tapUv).rgb;
        avgColor += tap;
        maxColor = max(maxColor, tap);
      }
    }
    avgColor /= 9.0;
    // Preserve 1-cell continuity for bright hair-thin stamens while letting the
    // Hero flower's #030102 dark contour shell carve a crisp negative-space border
    // against dim background light shafts and garden foliage.
    vec3 centerTap = texture2D(uSceneTex, cellCenterUv).rgb;
    float centerPeak = max(centerTap.r, max(centerTap.g, centerTap.b));
    float maxPeak = max(maxColor.r, max(maxColor.g, maxColor.b));
    float poolMix = (centerPeak < 0.018 && maxPeak < 0.36) ? 0.08 : 0.34;
    vec3 cellColor = mix(avgColor, maxColor, poolMix);

    // Subtle 4-neighbor halo restricted strictly to bright highlights so thin filaments stay 1-cell crisp
    vec2 stepUv = 1.15 / gridCount;
    vec3 n0 = max(texture2D(uSceneTex, clamp(cellCenterUv + vec2( stepUv.x, 0.0), 0.0, 1.0)).rgb - 0.55, 0.0);
    vec3 n1 = max(texture2D(uSceneTex, clamp(cellCenterUv + vec2(-stepUv.x, 0.0), 0.0, 1.0)).rgb - 0.55, 0.0);
    vec3 n2 = max(texture2D(uSceneTex, clamp(cellCenterUv + vec2(0.0,  stepUv.y), 0.0, 1.0)).rgb - 0.55, 0.0);
    vec3 n3 = max(texture2D(uSceneTex, clamp(cellCenterUv + vec2(0.0, -stepUv.y), 0.0, 1.0)).rgb - 0.55, 0.0);
    vec3 halo = (n0 + n1 + n2 + n3) * 0.25;

    float maxCh = max(cellColor.r, max(cellColor.g, cellColor.b));
    float luma = dot(cellColor, vec3(0.32, 0.54, 0.14));
    float energy = max(luma, maxCh * 0.82);

    vec3 bg = vec3(0.020, 0.012, 0.020);

    float glyphMask = 0.0;
    vec3 charColor = vec3(0.0);

    if (energy >= 0.012) {
      float shaped = clamp(pow(energy, 0.72) * 1.18, 0.02, 1.0);
      float glyphIdx = clamp(
        floor(shaped * (uGlyphCount - 1.0) + 0.5),
        1.0,
        uGlyphCount - 1.0
      );

      float col = mod(glyphIdx, uAtlasGrid.x);
      float row = floor(glyphIdx / uAtlasGrid.x);
      vec2 glyphLocalUv = clamp(vec2(localUv.x, 1.0 - localUv.y), 0.015, 0.985);
      vec2 atlasUv = (vec2(col, row) + glyphLocalUv) / uAtlasGrid;
      glyphMask = texture2D(uAtlasTex, atlasUv).r;

      // Preserve true hue: dim cool-white shafts stay soft silver, stalk stays olive-green,
      // and Lycoris radiata petals/stamens stay vivid scarlet with pale-gold tips.
      vec3 normalizedHue = cellColor / max(maxCh, 0.0001);
      float boost = mix(0.28, 1.28, smoothstep(0.02, 0.72, energy));
      charColor = mix(cellColor * 1.35, normalizedHue * boost, 0.38);
    }

    vec3 color = bg + charColor * glyphMask + halo * (0.18 + 0.16 * glyphMask);

    // Subtle CRT scanline + soft edge vignette
    float scanline = 0.95 + 0.05 * sin(gl_FragCoord.y * 1.5708 + uTime * 0.5);
    vec2 centered = vUv * 2.0 - 1.0;
    float vig = clamp(1.0 - dot(centered, centered) * 0.22, 0.55, 1.0);

    gl_FragColor = vec4(color * scanline * vig, 1.0);
  }
`;

export interface AsciiShaderUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uSceneTex: THREE.IUniform<THREE.Texture>;
  uAtlasTex: THREE.IUniform<THREE.Texture>;
  uResolution: THREE.IUniform<THREE.Vector2>;
  uCellSize: THREE.IUniform<THREE.Vector2>;
  uAtlasGrid: THREE.IUniform<THREE.Vector2>;
  uGlyphCount: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

/** Creates the fullscreen GLSL post-processing material that maps 3D pixels into 95 ASCII glyphs. */
export function createAsciiShaderMaterial(
  atlasTexture: THREE.Texture,
  sceneTexture: THREE.Texture,
  atlasCols: number,
  atlasRows: number,
  glyphCount: number,
): THREE.ShaderMaterial {
  const uniforms: AsciiShaderUniforms = {
    uSceneTex: { value: sceneTexture },
    uAtlasTex: { value: atlasTexture },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uCellSize: { value: new THREE.Vector2(8, 14) },
    uAtlasGrid: { value: new THREE.Vector2(atlasCols, atlasRows) },
    uGlyphCount: { value: glyphCount },
    uTime: { value: 0 },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
  });
}
