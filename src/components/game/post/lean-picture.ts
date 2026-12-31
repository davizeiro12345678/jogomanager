import {
  BufferGeometry,
  Camera,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoBlending,
  RGBAFormat,
  RGBFormat,
  Scene,
  ShaderMaterial,
  UnsignedInt101111Type,
  Vector2,
  WebGLRenderTarget,
  type IUniform,
  type Object3D,
  type Texture,
  type WebGLRenderer,
} from "three";

import { LUT_SIZE } from "@/game/graphics/grade";

/*
 * The broadcast picture of the Média level. The effect stack drew the whole
 * screen six times after the match (clean, bright parts, two of edge smoothing,
 * the mix), in 8 bytes a pixel, and cost a shared video chip 6 to 10 ms. Here the
 * screen is drawn once: the scene goes to a 4-byte multisampled target, which
 * smooths the edges, the glow is made in a sixty-fourth of the pixels, and one
 * shader does the glow, the film curve, the grade and the vignette together.
 */

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;

/**
 * The work of HdrSanitize, done where each texel of the scene is read. A single
 * NaN or Infinity spread by the glow flashes the whole frame white or black.
 * Comparisons are false for NaN, so non-finite or absurd channels fail.
 */
export const CLEAN_LIGHT = /* glsl */ `
vec3 cleanLight(const in vec3 c) {
  return min(vec3(
    (c.r > 0.0 && c.r < 1e6) ? c.r : 0.0,
    (c.g > 0.0 && c.g < 1e6) ? c.g : 0.0,
    (c.b > 0.0 && c.b < 1e6) ? c.b : 0.0), 24.0);
}
`;

/** The parts of the picture bright enough to glow, cleaned before any blur. */
export const brightShader = /* glsl */ `
#include <common>
uniform sampler2D inputBuffer;
uniform vec2 texel;
uniform float threshold;
varying vec2 vUv;
${CLEAN_LIGHT}
vec3 bright(const in vec2 pixels) {
  vec3 c = cleanLight(texture2D(inputBuffer, vUv + pixels * texel).rgb);
  return c * smoothstep(threshold, threshold + 0.16, luminance(c));
}
void main() {
  // Sixteen reads between four pixels each: every pixel counts exactly once, so
  // a small lamp keeps its glow while the camera moves.
  vec3 sum = vec3(0.0);
  for (int y = 0; y < 4; y++)
    for (int x = 0; x < 4; x++) sum += bright(vec2(x, y) * 2.0 - 3.0);
  gl_FragColor = vec4(sum / 16.0, 1.0);
}
`;

const shrinkShader = /* glsl */ `
uniform sampler2D inputBuffer;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  gl_FragColor = 0.25 * (texture2D(inputBuffer, vUv - texel)
    + texture2D(inputBuffer, vUv + vec2(texel.x, -texel.y))
    + texture2D(inputBuffer, vUv + vec2(-texel.x, texel.y))
    + texture2D(inputBuffer, vUv + texel));
}
`;

const spreadShader = /* glsl */ `
uniform sampler2D inputBuffer;
uniform sampler2D sharper;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec4 wide = 0.25 * texture2D(inputBuffer, vUv);
  wide += 0.125 * (texture2D(inputBuffer, vUv + vec2(texel.x, 0.0))
    + texture2D(inputBuffer, vUv - vec2(texel.x, 0.0))
    + texture2D(inputBuffer, vUv + vec2(0.0, texel.y))
    + texture2D(inputBuffer, vUv - vec2(0.0, texel.y)));
  wide += 0.0625 * (texture2D(inputBuffer, vUv + texel)
    + texture2D(inputBuffer, vUv - texel)
    + texture2D(inputBuffer, vUv + vec2(texel.x, -texel.y))
    + texture2D(inputBuffer, vUv + vec2(-texel.x, texel.y)));
  gl_FragColor = mix(texture2D(sharper, vUv), wide, 0.85);
}
`;

/** Glow, film curve, grade and vignette in the order of the effect stack. */
export const pictureShader = /* glsl */ `
#include <tonemapping_pars_fragment>
uniform sampler2D inputBuffer;
uniform sampler2D glow;
uniform sampler3D lut;
uniform float bloom;
uniform float vignette;
varying vec2 vUv;
${CLEAN_LIGHT}
void main() {
  vec3 c = cleanLight(texture2D(inputBuffer, vUv).rgb);
  vec3 g = texture2D(glow, vUv).rgb * bloom;
  c = ACESFilmicToneMapping(c + g - min(c * g, vec3(1.0)));
  c = sRGBTransferOETF(vec4(c, 1.0)).rgb;
  c = texture(lut, c * ${((LUT_SIZE - 1) / LUT_SIZE).toFixed(8)} + ${(0.5 / LUT_SIZE).toFixed(8)}).rgb;
  // The vignette darkens light; this is the same darkening on display values.
  c *= pow(smoothstep(0.8, 0.2397, distance(vUv, vec2(0.5)) * (vignette + 0.3)), 0.4167);
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Glow sizes: an eighth of the picture's side, then half of that each time. */
const GLOW_LEVELS = 3;

const draw = (name: string, fragmentShader: string, uniforms: Record<string, IUniform>) =>
  new ShaderMaterial({
    name,
    vertexShader,
    fragmentShader,
    uniforms: { inputBuffer: { value: null }, ...uniforms },
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

export type LeanLook = {
  bloom: number;
  bloomThreshold: number;
  vignette: number;
  grade: Texture;
};

export class LeanPicture {
  readonly scene: WebGLRenderTarget;
  readonly glow: readonly WebGLRenderTarget[];
  readonly bright = draw("HdrSanitizeBright", brightShader, {
    texel: { value: new Vector2() },
    threshold: { value: 2 },
  });
  readonly shrink = draw("GlowShrink", shrinkShader, { texel: { value: new Vector2() } });
  readonly spread = draw("GlowSpread", spreadShader, {
    sharper: { value: null },
    texel: { value: new Vector2() },
  });
  readonly picture = draw("LeanPicture", pictureShader, {
    glow: { value: null },
    lut: { value: null },
    bloom: { value: 0 },
    vignette: { value: 0 },
  });
  private readonly stage = new Scene();
  private readonly eye = new Camera();
  private readonly sheet: Mesh;
  private readonly size = new Vector2();

  /** `floats`: the device draws into packed 32-bit light; every desktop does. */
  constructor({ samples, floats }: { samples: number; floats: boolean }) {
    // Three unsigned floats in the 4 bytes of a plain canvas pixel. The match
    // blends over an opaque sky, so nothing reads the alpha this leaves out.
    const light = {
      type: floats ? UnsignedInt101111Type : HalfFloatType,
      format: floats ? RGBFormat : RGBAFormat,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      generateMipmaps: false,
    } as const;
    this.scene = new WebGLRenderTarget(1, 1, {
      ...light,
      samples,
      // Nothing reads the depth of the match after it is drawn.
      resolveDepthBuffer: false,
      storeMultisampledDepthBuffer: false,
    });
    this.scene.texture.name = "LeanPicture.scene";
    const blur = (count: number, name: string) =>
      Array.from({ length: count }, (_, level) => {
        const target = new WebGLRenderTarget(1, 1, { ...light, depthBuffer: false });
        target.texture.name = `LeanPicture.${name}${level}`;
        return target;
      });
    this.glow = [...blur(GLOW_LEVELS, "shrink"), ...blur(GLOW_LEVELS - 1, "spread")];
    const triangle = new BufferGeometry();
    triangle.setAttribute(
      "position",
      new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    this.sheet = new Mesh(triangle, this.picture);
    this.sheet.frustumCulled = false;
    this.stage.add(this.sheet);
    this.stage.matrixWorldAutoUpdate = false;
    this.picture.uniforms["glow"]!.value = this.glow[GLOW_LEVELS]!.texture;
  }

  /** Only uniforms: a goal changes the look and nothing is built again. */
  look({ bloom, bloomThreshold, vignette, grade }: LeanLook) {
    this.bright.uniforms["threshold"]!.value = bloomThreshold;
    const { uniforms } = this.picture;
    uniforms["bloom"]!.value = bloom;
    uniforms["vignette"]!.value = vignette;
    uniforms["lut"]!.value = grade;
  }

  setSize(width: number, height: number) {
    if (this.scene.width === width && this.scene.height === height) return;
    this.scene.setSize(width, height);
    for (let level = 0; level < GLOW_LEVELS; level++) {
      const side = 8 * 2 ** level;
      const w = Math.max(1, Math.round(width / side));
      const h = Math.max(1, Math.round(height / side));
      this.glow[level]!.setSize(w, h);
      this.glow[GLOW_LEVELS + level]?.setSize(w, h);
    }
  }

  private blit(
    renderer: WebGLRenderer,
    material: ShaderMaterial,
    from: WebGLRenderTarget,
    to: WebGLRenderTarget | null,
  ) {
    material.uniforms["inputBuffer"]!.value = from.texture;
    (material.uniforms["texel"]?.value as Vector2 | undefined)?.set(
      1 / from.width,
      1 / from.height,
    );
    this.sheet.material = material;
    renderer.setRenderTarget(to);
    renderer.render(this.stage, this.eye);
  }

  render(renderer: WebGLRenderer, match: Object3D, camera: Camera) {
    renderer.getDrawingBufferSize(this.size);
    this.setSize(this.size.x, this.size.y);
    const { glow } = this;
    const output = renderer.getRenderTarget();
    // The full stack leaves clearing off for a moment after it hands over.
    const { autoClear } = renderer;
    renderer.autoClear = true;
    renderer.setRenderTarget(this.scene);
    renderer.render(match, camera);
    // The sheet covers every pixel: clearing first is a write for nothing.
    renderer.autoClear = false;
    this.blit(renderer, this.bright, this.scene, glow[0]!);
    for (let level = 1; level < GLOW_LEVELS; level++)
      this.blit(renderer, this.shrink, glow[level - 1]!, glow[level]!);
    let wide = glow[GLOW_LEVELS - 1]!;
    for (let level = GLOW_LEVELS - 2; level >= 0; level--) {
      this.spread.uniforms["sharper"]!.value = glow[level]!.texture;
      const next = glow[GLOW_LEVELS + level]!;
      this.blit(renderer, this.spread, wide, next);
      wide = next;
    }
    this.blit(renderer, this.picture, this.scene, output);
    renderer.autoClear = autoClear;
  }

  dispose() {
    this.scene.dispose();
    for (const target of this.glow) target.dispose();
    for (const material of [this.bright, this.shrink, this.spread, this.picture])
      material.dispose();
    this.sheet.geometry.dispose();
  }
}
