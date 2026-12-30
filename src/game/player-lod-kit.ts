import { CLOTH_CREASE, CLOTH_RELIEF } from "./body-surface";
import { PRINT_COLUMNS, PRINT_ROWS } from "./instanced-shirt-print";
import * as THREE from "three";
import type { KitPattern } from "./kits";

export function lowKitPattern(pattern: KitPattern): number {
  return (
    (
      {
        stripes: 1,
        pin: 1,
        hoops: 2,
        band: 3,
        sash: 4,
        diagonal: 4,
        halves: 5,
        quarters: 6,
        checks: 6,
        chevron: 7,
      } as Partial<Record<KitPattern, number>>
    )[pattern] ?? 0
  );
}

/** Club patterns survive the distant instance path without 22 texture atlases
 * or extra meshes. Derivative filtering suppresses shimmer in wide cameras. */
export function applyLowKitShader(
  material: THREE.MeshStandardMaterial,
  wet = 0,
  prints?: THREE.Texture,
  folds = true,
) {
  const uniforms = { uLowWet: { value: THREE.MathUtils.clamp(wet, 0, 1) } };
  material.userData["lowKitUniforms"] = uniforms;
  material.customProgramCacheKey = () =>
    prints ? `instanced-club-kit-print-v5${folds ? "-folds" : ""}` : "instanced-club-kit-v4";
  material.onBeforeCompile = (shader) => {
    shader.uniforms["uLowWet"] = uniforms.uLowWet;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 lowKit; varying vec4 vLowKit; varying vec2 vLowKitUv;",
      )
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvLowKit = lowKit; vLowKitUv = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uLowWet; varying vec4 vLowKit; varying vec2 vLowKitUv;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float pattern = vLowKit.a;
        float stripe = 0.0;
        float coordinate = vLowKitUv.x * 10.0;
        if (pattern > 1.5 && pattern < 2.5) coordinate = vLowKitUv.y * 6.095;
        float wave = cos(coordinate * 6.2831853);
        float filterWidth = max(fwidth(coordinate) * 6.2831853, 0.04);
        if (pattern > 0.5 && pattern < 2.5) stripe = smoothstep(-filterWidth, filterWidth, wave);
        if (pattern > 1.5) stripe *= 1.0 - step(0.88, vLowKitUv.y);
        if (pattern > 2.5 && pattern < 3.5) stripe = 1.0 - smoothstep(0.08, 0.1, abs(vLowKitUv.y - 0.53));
        if (pattern > 3.5 && pattern < 4.5) stripe = 1.0 - smoothstep(0.08, 0.11, abs(vLowKitUv.y - vLowKitUv.x));
        if (pattern > 4.5 && pattern < 5.5) stripe = smoothstep(0.49, 0.51, vLowKitUv.x);
        if (pattern > 5.5 && pattern < 6.5) stripe = smoothstep(-filterWidth, filterWidth, sin(vLowKitUv.x * 12.56637) * sin(vLowKitUv.y * 12.56637));
        if (pattern > 6.5) stripe = 1.0 - smoothstep(0.045, 0.075, abs(vLowKitUv.y - (0.48 + abs(vLowKitUv.x - 0.5) * 0.6)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vLowKit.rgb, stripe * 0.88);
        // Subtle woven knit micro-texture & side-panel athletic seam shading.
        float weave = 0.985 + 0.015 * sin(vLowKitUv.x * 180.0) * sin(vLowKitUv.y * 180.0);
        float sidePanel = exp(-pow(abs(vLowKitUv.x - 0.5) / 0.035, 2.0)) * 0.06;
        float collar = smoothstep(0.94, 0.985, vLowKitUv.y);
        float hemBand = 1.0 - smoothstep(0.0, 0.03, vLowKitUv.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vLowKit.rgb, collar * 0.78);
        diffuseColor.rgb *= (1.0 - hemBand * 0.14 - sidePanel) * weave;
        vec2 crest = (vLowKitUv - vec2(0.085, 0.72)) / vec2(0.021, 0.04), foot = min(crest, 0.0);
        float shield = max(crest.y, abs(crest.x) + foot.y * foot.y), rim = max(fwidth(shield), 0.08);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vLowKit.rgb * 0.5, vec3(0.62), smoothstep(0.7, 0.7 + rim, shield)), 0.8 * (1.0 - smoothstep(1.0, 1.0 + rim, shield)));
        // Athletic torso AO + rain darkening.
        float chestShade = 0.94 + 0.09 * sin(clamp(vLowKitUv.y, 0.0, 1.0) * 3.14159265);
        float torsoAo = mix(0.72, 1.06, smoothstep(0.05, 0.85, vLowKitUv.y)) * chestShade;
        diffuseColor.rgb *= torsoAo * mix(1.0, 0.82, uLowWet);
      `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * mix(1.0, 0.54, uLowWet), 0.24, 1.0);`,
      )
      .replace(
        "#include <opaque_fragment>",
        `float lowRim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.8);
        outgoingLight += diffuseColor.rgb * lowRim * mix(0.24, 0.42, uLowWet);
        #include <opaque_fragment>`,
      );
    if (prints) {
      shader.uniforms["uShirtPrint"] = { value: prints };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec4 vShirtPrint;")
        .replace(
          "vLowKit = lowKit;",
          "vShirtPrint=vec4(position,floor(lowKit.a/8.));vLowKit=vec4(lowKit.rgb,mod(lowKit.a,8.));",
        );
      // Keep the source index intact for the lookup. UVs on sleeves and the
      // shoulder caps are shared, so project in unposed local coordinates.
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec4 vShirtPrint;uniform sampler2D uShirtPrint;${folds ? CLOTH_CREASE : ""}`,
        )
        // The same creases as the detailed athlete, so promotion shows no change.
        .replace(
          "#include <normal_fragment_maps>",
          folds
            ? `#include <normal_fragment_maps>
          vec2 cloth=vLowKitUv+vec2(0.25,0.0);float load=0.15,kind=0.0,slack=0.0118*(1.0-smoothstep(0.86,0.95,vLowKitUv.y));${CLOTH_RELIEF}`
            : "#include <normal_fragment_maps>",
        )
        .replace(
          "float chestShade =",
          `
           float slot = floor(vShirtPrint.w+0.5);
           float depthLocal = vShirtPrint.z;
           vec2 badge = vec2(0.5-vShirtPrint.x*1.48,0.64-vShirtPrint.y*1.63);
           float footprint=max(fwidth(badge.x),fwidth(badge.y));
           float inkWeight=(1.-smoothstep(0.12,0.29,footprint))*(1.-smoothstep(-0.26,-0.1,depthLocal));
           vec2 printCell=vec2(mod(slot,${PRINT_COLUMNS}.0),floor(slot/${PRINT_COLUMNS}.0));
           vec2 printUV=(printCell+clamp(badge,0.025,0.975))/vec2(${PRINT_COLUMNS}.0,${PRINT_ROWS}.0);
           vec4 letters=texture2D(uShirtPrint,printUV);
           float ink=dot(diffuseColor.rgb,vec3(0.2126,0.7152,0.0722))>0.46?1.0-letters.r:letters.r;
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(mix(0.012,0.94,ink)),inkWeight*letters.a);
           float chestShade =`,
        );
    }
  };
}
