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

  vec3 infernalRamp(float t) {
    vec3 c0 = vec3(0.078, 0.024, 0.031); // #140608 charcoal
    vec3 c1 = vec3(0.420, 0.051, 0.090); // #6b0d17 dark blood crimson
    vec3 c2 = vec3(0.784, 0.133, 0.094); // #c82218 crimson ember
    vec3 c3 = vec3(0.961, 0.416, 0.094); // #f56a18 molten orange
    vec3 c4 = vec3(1.000, 0.820, 0.361); // #ffd15c incandescent gold
    vec3 c5 = vec3(1.000, 0.953, 0.769); // #fff3c4 white-hot core

    if (t < 0.25) return mix(c0, c1, t / 0.25);
    if (t < 0.52) return mix(c1, c2, (t - 0.25) / 0.27);
    if (t < 0.78) return mix(c2, c3, (t - 0.52) / 0.26);
    if (t < 0.94) return mix(c3, c4, (t - 0.78) / 0.16);
    return mix(c4, c5, clamp((t - 0.94) / 0.06, 0.0, 1.0));
  }

  void main() {
    vec2 gridCount = max(uResolution / uCellSize, vec2(1.0));
    vec2 cellCoord = floor(vUv * gridCount);
    vec2 cellCenterUv = (cellCoord + 0.5) / gridCount;
    vec2 localUv = fract(vUv * gridCount);

    vec3 rawColor = texture2D(uSceneTex, cellCenterUv).rgb;

    // Subtle 4-neighbor ember halo around incandescent regions without blurring glyphs
    vec2 stepUv = 1.25 / gridCount;
    vec3 n0 = max(texture2D(uSceneTex, clamp(cellCenterUv + vec2( stepUv.x, 0.0), 0.0, 1.0)).rgb - 0.25, 0.0);
    vec3 n1 = max(texture2D(uSceneTex, clamp(cellCenterUv + vec2(-stepUv.x, 0.0), 0.0, 1.0)).rgb - 0.25, 0.0);
    vec3 n2 = max(texture2D(uSceneTex, clamp(cellCenterUv + vec2(0.0,  stepUv.y), 0.0, 1.0)).rgb - 0.25, 0.0);
    vec3 n3 = max(texture2D(uSceneTex, clamp(cellCenterUv + vec2(0.0, -stepUv.y), 0.0, 1.0)).rgb - 0.25, 0.0);
    vec3 halo = (n0 + n1 + n2 + n3) * 0.25;

    float luma = max(
      dot(rawColor, vec3(0.38, 0.50, 0.12)),
      max(rawColor.r, max(rawColor.g, rawColor.b)) * 0.72
    );
    vec3 bg = vec3(0.020, 0.008, 0.012);

    float glyphMask = 0.0;
    vec3 charColor = vec3(0.0);

    if (luma >= 0.008) {
      float shaped = clamp(pow(luma, 0.62) * 1.32, 0.04, 1.0);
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

      charColor = mix(infernalRamp(shaped), rawColor * 1.55, 0.35);
      charColor *= (1.15 + 0.45 * shaped);
    }

    vec3 color = bg + charColor * glyphMask + halo * (0.22 + 0.18 * glyphMask);

    // Subtle CRT scanline + soft edge vignette
    float scanline = 0.94 + 0.06 * sin(gl_FragCoord.y * 1.5708 + uTime * 0.5);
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
