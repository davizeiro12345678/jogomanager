import * as THREE from "three";

/** Smooth value noise shared by the skin, cloth and hair surfaces. */
export const SURFACE_NOISE = `
float surfaceNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);f*=f*(3.0-2.0*f);
  vec4 h=fract(sin(vec4(0.0,1.0,57.0,58.0)+cell.x+cell.y*57.0)*43758.5453);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
`;

/** Depth of the creases of a hanging garment, for the detailed and the distant
 * athlete alike: long drapes that open towards the free hem, a few buckles above
 * it, and rays of tension from the armpit of a shirt or the hip of shorts. `c` is
 * the garment UV with the hem at zero, `load` how far the arms pull and `legs`
 * one for shorts. The noise is stretched along each fold and only leans a little:
 * where it was free to turn, its contours crawled over the cloth like worms. */
export const CLOTH_CREASE = `${SURFACE_NOISE}
float clothHem(vec2 c,float legs){return 1.0-smoothstep(0.1,0.85,mix(c.y,abs(c.y-0.45),legs));}
float clothValley(vec2 p,float soft){
  float v=2.0*surfaceNoise(p)-1.0;
  v=max(0.0,1.0+soft-sqrt(v*v+soft*soft));
  return v*v;
}
float clothCrease(vec2 c,float load,float legs){
  float flank=fract(c.x*2.0)*2.0-1.0,side=abs(flank);
  float sway=surfaceNoise(vec2(c.x*4.0+3.0,c.y*0.9+9.0))-0.5;
  float lean=sway*(2.6-1.4*c.y)+c.y*1.1*sign(flank)*smoothstep(0.0,0.3,side)*(1.0-smoothstep(0.7,1.0,side));
  float drape=clothValley(vec2(c.x*mix(12.0,15.0,legs)+lean,c.y*0.8+5.0),0.2);
  float buckle=clothValley(vec2(c.x*9.0-sway*4.0+40.0,c.y*3.4+side*1.5+13.0),0.3);
  vec2 pull=vec2(mix(flank*0.62,side*0.5-0.25,legs),mix(0.84,1.06,legs)-c.y);
  float reach=length(pull);
  float ray=clothValley(vec2(atan(pull.y,mix(abs(pull.x),pull.x,legs))*mix(2.6,3.4,legs)+20.0,reach*1.1+pull.x+2.0),0.25);
  return drape*(0.25+0.75*clothHem(c,legs))
    +buckle*0.4*smoothstep(0.02,0.2,c.y)*(1.0-smoothstep(0.35,0.7,c.y))
    +ray*smoothstep(0.08,0.24,reach)*(1.0-smoothstep(0.3,0.62,reach))*(0.6+load);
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
  diffuseColor.rgb*=1.0-17.0*slack*crease;
`;

/** Folds, knit, stains, sweat and rain in garment UVs: one program for shirt,
 * sleeves, shorts and socks, no texture. `state` is [dirt, sweat, wet, garment]
 * and the garment is 0 for a shirt, 1 for shorts, 2 for a tight ribbed sock and 3
 * for the upper of a boot; -1 is a sleeve, whose narrow tube folds in proportion,
 * and -2 a thermal layer that clings to the arm. */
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
      float load = vClothLoad, legs = clamp(uCloth.w, 0.0, 1.0), sock = step(1.5, uCloth.w);
      float slack = mix(0.012 * exp2(min(uCloth.w, 0.0) * 1.5), 0.002, sock);${CLOTH_RELIEF}
      // The shirt hangs over the waistband.
      diffuseColor.rgb *= 1.0 - 0.4 * legs * smoothstep(0.8, 0.98, cloth.y);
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
  material.customProgramCacheKey = () => "cloth-metric-folds-v13";
}

/** A sleeve or a glove on the instanced skin material of a distant athlete: a
 * negative colour keeps the light and the pigment of the skin off it. */
export const coveredLimb = (color: THREE.Color) => color.multiplyScalar(-1);

/** The lamps on a surface that light gets into. `soften` declares `wrap`, how far
 * past the terminator each colour still arrives, and `deep`, how much of the
 * brightness that adds is taken back. */
function scatteredLight(soften: string): string {
  return THREE.ShaderChunk.lights_physical_pars_fragment.replace(
    /reflectedLight\.directDiffuse ?\+= ?irradiance ?\*/,
    `${soften}
	vec3 scatter = max(vec3(0.0), (dot(geometryNormal, directLight.direction) + wrap) / (1.0 + wrap));
	// Red alone reaches the very end, and drew a lipstick line round the neck.
	scatter.gb = max(scatter.gb, scatter.r * vec2(0.42, 0.32));
	reflectedLight.directDiffuse += scatter * mix(vec3(1.0), sqrt(scatter), deep) * directLight.color *`,
  );
}

/** Whiskers catch the light of the skin they stand on. With the hard terminator
 * of a solid the hollow of the jaw turned black under the beard alone. */
export function applyBeardSurface<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_physical_pars_fragment>",
      scatteredLight("vec3 wrap = vec3(0.3, 0.2, 0.16); float deep = 0.4;"),
    );
  };
  material.customProgramCacheKey = () => "beard-scatter-v2";
  return material;
}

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
        `#define BARE_SKIN
#include <common>
varying vec2 vSkinSurfaceUv;
varying vec2 vSkinKind;
uniform float skinRainWet;${SURFACE_NOISE}
float skinFair(vec3 tone) { return smoothstep(0.04, 0.4, dot(tone, vec3(0.3, 0.6, 0.1))); }`,
      )
      .replace(
        "#include <lights_physical_pars_fragment>",
        scatteredLight(`// Melanin keeps the light that a fair skin scatters back red: a dark one
	// turns away from the lamp just as softly, in its own colour.
	float fair = skinFair(material.diffuseContribution);
	// Any redder and the edge of the shade is a stripe painted down the leg.
	vec3 wrap = mix(vec3(0.18, 0.15, 0.13), vec3(0.2, 0.11, 0.08), fair) * vSkinKind.y;
	float deep = vSkinKind.y * fair;`),
      )
      .replace(
        "#include <lights_physical_fragment>",
        `float mottle = surfaceNoise(vSkinSurfaceUv * vec2(23.0, 17.0)) * 0.6
        + surfaceNoise(vSkinSurfaceUv * vec2(71.0, 53.0)) * 0.4;
      // Pores and down only where a close camera can resolve them.
      vec2 pore = vSkinSurfaceUv * vec2(520.0, 340.0);
      float blurred = smoothstep(0.5, 1.6, length(fwidth(pore)));
      float grain = (surfaceNoise(pore) - 0.5) * (1.0 - blurred);
      mottle += grain;
      // Cut hairs speckle and dull the skin, so a shaved scalp or jaw does not
      // shine like a painted one.
      float stubble = vSkinKind.x * vSkinKind.y;
      diffuseColor.rgb *= 1.0 + stubble * grain;
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.05, 1.03, 1.02), mix(vec3(0.95, 0.93, 0.92), vec3(0.97, 0.89, 0.87), skinFair(diffuseColor.rgb)), mottle), vSkinKind.y);
      #include <lights_physical_fragment>
      float faceFront = 1.0 - smoothstep(0.08, 0.24, min(vSkinSurfaceUv.x, 1.0 - vSkinSurfaceUv.x));
      float faceTZone = faceFront * (exp(-pow(abs((vSkinSurfaceUv.y - 0.72) / 0.13), 2.0))
        + 0.75 * exp(-pow(abs((vSkinSurfaceUv.y - 0.48) / 0.11), 2.0)));
      // Relief too small to see still spreads the light. Without it the sun drew
      // one thin white line down every limb, as on moulded plastic.
      material.roughness = clamp(material.roughness + vSkinKind.y * ((mottle - 0.8 * grain - 0.5) * 0.3 + blurred * 0.13
        - faceTZone * (0.07 + skinRainWet * 0.16)), 0.4 - skinRainWet * 0.06, 1.0);
      material.roughness = mix(material.roughness, 1.0, stubble);
      #ifdef USE_CLEARCOAT
        material.clearcoat *= 1.0 - stubble;
        material.clearcoatRoughness = max(0.16, material.clearcoatRoughness - faceTZone * (0.08 + skinRainWet * 0.16));
      #endif`,
      );
  };
  material.customProgramCacheKey = () => "skin-scatter-v17";
}
