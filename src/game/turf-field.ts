import * as THREE from "three";
import { pitchSurfaceUniforms } from "./pitch-material";
import { TURF_SHADING_GLSL } from "./turf-shading";

/** Eleven centimetres a texel, about the edge of a mown stripe. */
const WIDTH = 1024;
const HEIGHT = 704;

/**
 * Stripes, growth, wear and snow drifts of one pitch never change during a
 * match, yet the low preset worked them out again for every pixel of every
 * frame. This draws them once, with the very functions of the other presets,
 * and hands them to the material as `turfField`: red and green lie of the
 * leaves, blue growth (or, under snow, its drifts), alpha wear.
 *
 * The pixels come back to the CPU, so a phone that drops its graphics context
 * in the background uploads them again like any other texture.
 */
export function bakeTurfField(
  renderer: THREE.WebGLRenderer,
  surface: THREE.Material,
  snow: boolean,
) {
  const uniforms = pitchSurfaceUniforms(surface);
  const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { depthBuffer: false });
  const texel = `vec2(${((uniforms.pitchHalf.value.x * 2) / WIDTH).toFixed(4)}, ${((uniforms.pitchHalf.value.y * 2) / HEIGHT).toFixed(4)})`;
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms },
      vertexShader:
        "varying vec2 at; void main() { at = position.xy; gl_Position = vec4(at, 0.0, 1.0); }",
      fragmentShader: `varying vec2 at;
        ${TURF_SHADING_GLSL}
        void main() {
          vec2 xz = at * pitchHalf;
          turfGround(xz, ${texel}, 0.0);
          gl_FragColor = vec4(turfLay / TURF_LAY_SPAN + 0.5,
            ${snow ? "turfDrifts(xz)" : "turfPatch"} * 0.5 + 0.5, turfTraffic);
        }`,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sheet.frustumCulled = false;
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  // A lost context writes nothing: plain grass until the caller draws again.
  for (let i = 0; i < pixels.length; i++) pixels[i] = (i & 3) === 3 ? 0 : 128;
  const output = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(sheet, new THREE.Camera());
  renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
  renderer.setRenderTarget(output);
  for (const used of [target, sheet.geometry, sheet.material]) used.dispose();

  const field = new THREE.DataTexture(pixels, WIDTH, HEIGHT);
  field.name = "turf-field";
  field.magFilter = THREE.LinearFilter;
  field.minFilter = THREE.LinearMipmapLinearFilter;
  field.generateMipmaps = true;
  field.anisotropy = 4;
  field.needsUpdate = true;
  uniforms.turfField.value = field;
  return field;
}
