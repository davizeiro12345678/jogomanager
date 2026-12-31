import * as THREE from "three";

export type GrassBladeMaterialOptions = Readonly<{
  /** WebGPURenderer does not execute GLSL `onBeforeCompile` hooks. */
  webgl2?: boolean;
  wet?: number;
}>;

/** One material for all field chunks. World-space wind is converted into each
 * blade's local orientation; root shading and distance fade need no textures. */
export function createGrassBladeMaterial(
  color = "#46824b",
  { webgl2 = true, wet = 0 }: GrassBladeMaterialOptions = {},
) {
  const wetness = THREE.MathUtils.clamp(Number.isFinite(wet) ? wet : 0, 0, 1);
  const uniforms = {
    uTime: { value: 0 },
    uBall: { value: new THREE.Vector3() },
    uWind: { value: 1 },
    uWindDirection: { value: new THREE.Vector2(0.83, 0.55) },
    uPlayers: { value: Array.from({ length: 22 }, () => new THREE.Vector3(1000, 0, 1000)) },
    uPlayerCount: { value: 0 },
    uWetness: { value: wetness },
    uLightTint: { value: new THREE.Color("#e8f2ff") },
  };
  const material = new THREE.MeshStandardMaterial({
    // Wet blades reflect less diffuse light and have smoother surfaces.
    color: new THREE.Color(color).multiplyScalar(1 - wetness * 0.24),
    roughness: 0.9 - wetness * 0.18,
    metalness: 0,
    // Colour arrives per instance. Asking for a vertex attribute this geometry
    // does not have made WebGL read zeros and painted every blade black.
    vertexColors: false,
    side: THREE.DoubleSide,
  });
  material.customProgramCacheKey = () =>
    `match-grass-contact-wind-v6:${webgl2 ? "webgl2" : "webgpu-standard"}`;
  if (webgl2)
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
        uniform float uTime; uniform float uWind; uniform vec3 uBall;
        uniform vec2 uWindDirection; varying float vGrassHeight;
        varying float vGrassStripe; varying float vGrassGrazing;`,
        )
        .replace(
          "varying float vGrassHeight;",
          "varying float vGrassHeight; uniform vec3 uPlayers[22]; uniform int uPlayerCount;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        vec3 wp = instanceMatrix[3].xyz;
        float h = clamp(position.y / 0.035, 0.0, 1.0);
        vGrassHeight = h;
        vec3 toCam = cameraPosition - wp;
        float camDist = length(toCam);
        vGrassGrazing = pow(1.0 - clamp(abs(toCam.y) / max(camDist, 0.2), 0.0, 1.0), 2.0);
        float fade = 1.0 - smoothstep(18.0, 30.0, camDist);
        if (fade <= 0.001) {
          transformed = vec3(0.0);
        } else {
        // Per-clump organic height & lean clustering for richer foreground turf tufts.
        vec2 clumpCell = floor(wp.xz * 1.45);
        float clumpHash = fract(sin(dot(clumpCell, vec2(127.1, 311.7))) * 43758.5453);
        float clumpAngle = clumpHash * 6.2831853;
        float nearLush = 1.0 + 0.24 * (1.0 - smoothstep(6.0, 16.0, camDist));
        float clumpScale = (0.86 + 0.48 * clumpHash) * nearLush;
        transformed.y *= clumpScale;
        vec2 clumpLean = vec2(cos(clumpAngle), sin(clumpAngle)) * (0.0055 + 0.0055 * fract(clumpHash * 7.13)) * h * h;
        float travel = dot(wp.xz, uWindDirection);
        float gust = 0.65 + 0.25 * sin(uTime * 0.43 - travel * 0.055)
                         + 0.10 * sin(uTime * 0.91 + wp.z * 0.09);
        float w = sin(uTime * 1.7 - travel * 0.35)
                + 0.35 * sin(uTime * 3.1 - travel * 0.9);
        vec2 d = wp.xz - uBall.xz;
        float near = (1.0 - smoothstep(0.15, 1.35, length(d))) *
          (1.0 - smoothstep(0.25, 0.9, uBall.y));
        vec3 bend = vec3(uWindDirection.x, 0.0, uWindDirection.y) * w * gust * 0.0085 * h * h * uWind;
        bend.xz += clumpLean;
        vec2 ballDirection = normalize(d + vec2(0.0001));
        bend += vec3(ballDirection.x, 0.0, ballDirection.y) * near * 0.034 * h;
        float trample = 0.0;
        for (int i = 0; i < 22; i++) {
          if (i >= uPlayerCount) break;
          vec2 offset = wp.xz - uPlayers[i].xz;
          // Beyond 0.56 m the original contact contribution is exactly zero.
          // A conservative squared-distance bound avoids length/normalize for
          // distant players without changing the near-contact falloff.
          if (dot(offset, offset) > 0.314) continue;
          float contact = 1.0 - smoothstep(0.12, 0.56, length(offset));
          trample = max(trample, contact);
          bend.xz += normalize(offset + vec2(0.001)) * contact * 0.033 * h * h;
        }
        transformed += vec3(dot(bend, normalize(instanceMatrix[0].xyz)), 0.0,
                            dot(bend, normalize(instanceMatrix[2].xyz)));
        transformed.y = max(0.0, transformed.y - (near * 0.012 + trample * 0.025) * h) * fade;
        transformed.xz *= fade;
        }`,
        )
        .replace(
          "#include <color_vertex>",
          `#include <color_vertex>
        // Compute mow stripe before color modulation (#include <color_vertex> runs before <begin_vertex>).
        vGrassStripe = smoothstep(-0.14, 0.14, sin((instanceMatrix[3].x + 52.5) * 0.52359878));
        vColor.rgb *= mix(vec3(0.54, 0.66, 0.48), vec3(1.14, 1.18, 0.94), clamp(position.y / 0.035, 0.0, 1.0));
        vColor.rgb *= mix(vec3(0.90, 0.94, 0.92), vec3(1.10, 1.07, 1.04), vGrassStripe);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uWetness; uniform vec3 uLightTint; varying float vGrassHeight; varying float vGrassStripe; varying float vGrassGrazing;",
        )
        .replace(
          "#include <normal_fragment_begin>",
          // Both faces of a blade share the upward ground normal. The default
          // double-sided flip pointed back faces at the soil and blackened them.
          "#include <normal_fragment_begin>\n        normal *= faceDirection;",
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
        float wetTipSpec = uWetness * pow(vGrassHeight, 1.8) * (0.42 + 0.58 * vGrassGrazing) * (0.72 + 0.28 * vGrassStripe);
        float backlitTip = pow(vGrassHeight, 1.25) * (gl_FrontFacing ? 0.095 : 0.26);
        totalEmissiveRadiance += diffuseColor.rgb * backlitTip
          + uLightTint * wetTipSpec * 0.24;`,
        );
    };
  return { material, uniforms };
}
