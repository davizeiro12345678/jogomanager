import * as THREE from "three";

/** Smooth value noise shared by the skin and cloth surfaces. */
const SURFACE_NOISE = `
float surfaceNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);f*=f*(3.0-2.0*f);
  vec4 h=fract(sin(vec4(0.0,1.0,57.0,58.0)+cell.x+cell.y*57.0)*43758.5453);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
`;

/** Creases of a hanging garment, for the detailed and the distant athlete alike:
 * soft bulges parted by narrower valleys. Drapes open towards the free hem and
 * pulls run in from each armpit. `c` is the garment UV with the hem at zero,
 * `load` how far the arms pull and `legs` one for shorts. */
export const CLOTH_CREASE = `${SURFACE_NOISE}
float clothHem(vec2 c,float legs){return 1.0-smoothstep(0.1,0.85,mix(c.y,abs(c.y-0.45),legs));}
float clothCrease(vec2 c,float load,float legs){
  float side=abs(fract(c.x*2.0)-0.5)*2.0;
  float drift=surfaceNoise(c*vec2(7.0,4.0)+7.0);
  float drape=1.0-abs(2.0*surfaceNoise(vec2(c.x*13.0+drift*2.6,c.y*1.9+3.0))-1.0);
  float pull=1.0-abs(2.0*surfaceNoise(vec2(c.y*6.5+side*4.0+drift*2.2,side*1.3+floor(c.x*4.0)*9.0))-1.0);
  float reach=smoothstep(0.0,0.3,c.y)*(1.0-smoothstep(0.7,0.95,c.y))*smoothstep(0.05,0.5,side);
  return drape*drape*(0.25+0.75*clothHem(c,legs))+pull*pull*reach*(0.7+load);
}
`;

/** Bends `normal` by the crease and shades its valley; goes after the normal maps.
 * Three taps, because the hardware derivative of a noise is a staircase. `slack`
 * is the height in metres against the real surface derivatives, so the relief
 * belongs to the garment and does not slide when the camera moves. */
export const CLOTH_RELIEF = `
  vec2 clothDx=dFdx(cloth),clothDy=dFdy(cloth);
  float clothNear=1.0-smoothstep(0.35,1.3,(length(clothDx)+length(clothDy))*13.0);
  float crease=clothCrease(cloth,load,legs);
  vec2 clothRise=vec2(clothCrease(cloth+clothDx,load,legs),clothCrease(cloth+clothDy,load,legs))-crease;
  crease*=clothNear;
  vec3 clothX=dFdx(-vViewPosition),clothY=dFdy(-vViewPosition);
  vec3 clothU=cross(clothY,normal),clothV=cross(normal,clothX);
  float clothDet=dot(clothX,clothU)*faceDirection;
  normal=normalize(max(abs(clothDet),1e-12)*normal+sign(clothDet)*clothNear*slack*(clothRise.x*clothU+clothRise.y*clothV));
  diffuseColor.rgb*=1.0-29.0*slack*crease;
`;

/** Folds, knit, stains, sweat and rain in garment UVs: one program for shirt,
 * sleeves, shorts and socks, no texture. `state` is [dirt, sweat, wet, garment]
 * and the garment is 0 for a shirt, 1 for shorts, 2 for a tight ribbed sock and 3
 * for the upper of a boot. */
export function applyClothSurface(
  material: THREE.Material,
  state: [number, number, number, number],
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms["uCloth"] = { value: new THREE.Vector4(...state) };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vClothUv;\nvarying float vClothLoad;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      vClothUv = uv;
      vClothLoad = 0.15;
      #if defined(USE_MORPHTARGETS) && MORPHTARGETS_COUNT == 5
        vClothLoad = clamp(morphTargetInfluences[4], 0.0, 1.0);
      #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vClothUv;
varying float vClothLoad;
uniform vec4 uCloth;${CLOTH_CREASE}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      vec2 cloth = vClothUv;
      float load = vClothLoad, legs = min(uCloth.w, 1.0), sock = step(1.5, uCloth.w);
      float slack = mix(0.0075, 0.002, sock);${CLOTH_RELIEF}
      float hem = clothHem(cloth, legs), clothSide = abs(fract(cloth.x * 2.0) - 0.5) * 2.0;
      // The open knit of a match shirt, once the camera is close enough.
      vec2 knit = cloth * mix(vec2(300.0, 190.0), vec2(56.0, 0.0), sock);
      diffuseColor.rgb *= 1.0 - mix(0.13, 0.34, sock) * step(uCloth.w, 2.5) * (1.0 - smoothstep(0.2, 0.55, length(fwidth(knit))))
        * (0.5 + 0.5 * sin(6.2832 * knit.x) * mix(sin(6.2832 * knit.y), 1.0, sock));
      float stain = surfaceNoise(cloth * vec2(15.0, 9.0) + 31.0) * 0.65
        + surfaceNoise(cloth * vec2(47.0, 31.0)) * 0.35;
      // Sweat soaks the chest, spine and armpits first; mud climbs from below.
      float soaked = mix(smoothstep(0.35, 0.95, cloth.y + 0.25 * clothSide), hem, legs);
      soaked = max(uCloth.z, (1.0 - smoothstep(0.3, 0.62, stain - 0.35 * uCloth.y * soaked)) * uCloth.y * soaked);
      float mud = uCloth.x * smoothstep(0.86 - 0.42 * uCloth.x * (0.45 + 0.55 * hem), 0.92, stain + 0.12 * clothSide);
      diffuseColor.rgb *= 1.0 - 0.26 * soaked;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.07, 0.03), 0.72 * mud);
      roughnessFactor = clamp(roughnessFactor - 0.2 * soaked + 0.1 * mud, 0.3, 1.0);`,
      );
  };
  material.customProgramCacheKey = () => "cloth-metric-folds-v11";
}

/** A sleeve or a glove on the instanced skin material of a distant athlete: a
 * negative colour keeps the light and the pigment of the skin off it. */
export const coveredLimb = (color: THREE.Color) => color.multiplyScalar(-1);

/** Skin that scatters: red light travels furthest under the surface, so the
 * terminator warms before it darkens. The lights do it themselves, instead of
 * a tint added afterwards that glowed on every edge like wax. Pigment varies
 * and the oily zones break the highlight. No map or material is added. */
export function applySkinSurface(material: THREE.Material, wet = 0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms["skinRainWet"] = { value: wet };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vSkinSurfaceUv;\nvarying vec2 vSkinKind;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSkinSurfaceUv = uv;")
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>
      // Cut hairs painted on the geometry (red, which lips and cheeks keep), and
      // whether this is skin at all: see ` +
          "`coveredLimb`" +
          `.
      vSkinKind = vec2(0.0, 1.0);
      #ifdef USE_COLOR
        vSkinKind.x = clamp(1.0 - color.r, 0.0, 1.0);
      #endif
      #ifdef USE_INSTANCING_COLOR
        vSkinKind.y = step(0.0, dot(instanceColor, vec3(1.0)));
        vColor.rgb = abs(vColor.rgb);
      #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vSkinSurfaceUv;
varying vec2 vSkinKind;
uniform float skinRainWet;${SURFACE_NOISE}`,
      )
      .replace(
        "#include <lights_physical_pars_fragment>",
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(
          /reflectedLight\.directDiffuse ?\+= ?irradiance ?\*/,
          `vec3 wrap = vec3(0.3, 0.1, 0.05) * vSkinKind.y;
	vec3 scatter = max(vec3(0.0), (dot(geometryNormal, directLight.direction) + wrap) / (1.0 + wrap));
	reflectedLight.directDiffuse += scatter * mix(vec3(1.0), sqrt(scatter), vSkinKind.y) * directLight.color *`,
        ),
      )
      .replace(
        "#include <lights_physical_fragment>",
        `float mottle = surfaceNoise(vSkinSurfaceUv * vec2(23.0, 17.0)) * 0.6
        + surfaceNoise(vSkinSurfaceUv * vec2(71.0, 53.0)) * 0.4;
      // Pores and down only where a close camera can resolve them.
      vec2 pore = vSkinSurfaceUv * vec2(520.0, 340.0);
      float grain = (surfaceNoise(pore) - 0.5) * (1.0 - smoothstep(0.5, 1.6, length(fwidth(pore))));
      mottle += grain;
      // Cut hairs speckle and dull the skin, so a shaved scalp or jaw does not
      // shine like a painted one.
      float stubble = vSkinKind.x * vSkinKind.y;
      diffuseColor.rgb *= 1.0 + stubble * grain;
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.05, 1.03, 1.02), vec3(0.97, 0.89, 0.87), mottle), vSkinKind.y);
      #include <lights_physical_fragment>
      float faceFront = 1.0 - smoothstep(0.08, 0.24, min(vSkinSurfaceUv.x, 1.0 - vSkinSurfaceUv.x));
      float faceTZone = faceFront * (exp(-pow(abs((vSkinSurfaceUv.y - 0.72) / 0.13), 2.0))
        + 0.75 * exp(-pow(abs((vSkinSurfaceUv.y - 0.48) / 0.11), 2.0)));
      material.roughness = clamp(material.roughness + vSkinKind.y * ((mottle - 0.5) * 0.22
        - faceTZone * (0.07 + skinRainWet * 0.16)), 0.34, 1.0);
      material.roughness = mix(material.roughness, 1.0, stubble);
      #ifdef USE_CLEARCOAT
        material.clearcoat *= 1.0 - stubble;
        material.clearcoatRoughness = max(0.16, material.clearcoatRoughness - faceTZone * (0.08 + skinRainWet * 0.16));
      #endif`,
      );
  };
  material.customProgramCacheKey = () => "skin-scatter-v12";
}
