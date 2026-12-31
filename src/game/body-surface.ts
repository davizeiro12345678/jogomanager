import * as THREE from "three";

/** Smooth value noise shared by the skin, cloth and hair surfaces. */
export const SURFACE_NOISE = `
float surfaceNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);f*=f*(3.0-2.0*f);
  vec4 h=fract(sin(vec4(0.0,1.0,57.0,58.0)+cell.x+cell.y*57.0)*43758.5453);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
`;

/** Height, from valley to ridge, of the folds of a garment that hangs from a body,
 * for the detailed and the distant athlete alike. Cloth folds where it is held:
 * rays leave the armpit of a shirt and the crotch of shorts, drapes open towards
 * the free hem, buckles stack above the hip and at the ankle of a sock. `c` is the
 * garment UV with the hem at zero, `load` how far the arms pull and `kind` the
 * garment of `applyClothSurface`. The noise only bends the folds: where it drew
 * them itself, its contours crawled over the cloth like worms. The folds lean by
 * `twist`, which dies at the side seams: a lean that changed hands there cut a
 * dashed line down the flank. */
export const CLOTH_CREASE = `${SURFACE_NOISE}
float clothRidge(float p){float t=max(0.0,0.5+0.5*cos(6.2832*p));return t*t*sqrt(t);}
float clothCrease(vec2 c,float load,float kind){
  float flank=fract(c.x*2.0)*2.0-1.0,side=abs(flank),twist=flank*(1.0-side*side),y=c.y;
  float sway=surfaceNoise(vec2(abs(fract(c.x)-0.5)*6.0+3.0,y*2.3+9.0))-0.5;
  if(kind>1.5)return kind>2.5?0.0:0.7*clothRidge(y*15.0+sway*2.2+twist)*(1.0-smoothstep(0.06,0.34,y));
  float legs=step(0.5,kind),hang=1.0-smoothstep(0.12,mix(0.62,0.85,legs),y);
  if(kind<-0.5)return 0.9*clothRidge(y*2.6-side*1.2+sway*1.6)*smoothstep(0.12,0.3,y)*(1.0-smoothstep(0.55,0.9,y))
    +0.6*clothRidge(c.x*6.0+sway*2.2+y*1.1)*smoothstep(0.0,0.12,y)*(1.0-smoothstep(0.2,0.8,y));
  float across=(1.0-side)*0.42+0.02,down=mix(0.8,0.5,legs)-y,reach=sqrt(across*across+down*down);
  float ray=clothRidge(atan(down,across)*1.55+sway*0.9+reach*0.7)*smoothstep(0.05,0.17,reach)*(1.0-smoothstep(0.2,0.56,reach))*(1.0-smoothstep(0.78,0.95,y));
  float drape=clothRidge(c.x*mix(10.0,14.0,legs)+sway*2.4+y*twist*3.0)*hang;
  float buckle=clothRidge(y*8.0+side*1.5+sway*1.8)*smoothstep(-0.3,0.9,side)*smoothstep(0.1,0.2,y)*(1.0-smoothstep(0.36,0.6,y))*(1.0-legs);
  return ray*(0.75+0.5*load)*(1.0-0.55*legs)+drape*(0.75-0.1*legs)+buckle*0.85+sway*0.3;
}
`;

/** Bends `normal` by the folds and shades their valleys; goes after the normal maps.
 * Three taps, because the hardware derivative of a noise is a staircase. `slack`
 * is the height in metres against the real surface derivatives, so the relief
 * belongs to the garment and does not slide when the camera moves; it settles from
 * a few metres on, where a sunlit fold is a sawtooth of pixels. The atlas keeps
 * its prints a little less opaque: a badge is sewn on top. */
export const CLOTH_RELIEF = `
  vec2 clothDx=dFdx(cloth),clothDy=dFdy(cloth);
  float clothNear=1.0-smoothstep(-0.1,0.6,(length(clothDx)+length(clothDy))*13.0);
  float crease=0.0;
  vec2 clothRise=vec2(0.0);
  if(clothNear>0.0){
    crease=clothCrease(cloth,load,kind);
    clothRise=slack*(vec2(clothCrease(cloth+clothDx,load,kind),clothCrease(cloth+clothDy,load,kind))-crease);
  }
  #ifdef USE_MAP
    float ink=diffuseColor.a;
    clothRise+=0.004*(ink-vec2(texture2D(map,vMapUv+clothDx).a,texture2D(map,vMapUv+clothDy).a));
  #endif
  vec3 clothX=dFdx(-vViewPosition),clothY=dFdy(-vViewPosition);
  vec3 clothU=cross(clothY,normal),clothV=cross(normal,clothX);
  float clothDet=dot(clothX,clothU)*faceDirection;
  normal=normalize(max(abs(clothDet),1e-12)*normal-sign(clothDet)*clothNear*(clothRise.x*clothU+clothRise.y*clothV));
  diffuseColor.rgb*=1.0-clothNear*22.0*slack*(1.0-smoothstep(0.0,0.6,crease+0.12));
`;

/** Folds, knit, trims, stains, sweat and rain in garment UVs: one program for
 * shirt, sleeves, collar, shorts and socks, no texture. `state` is [dirt, sweat,
 * wet, garment] and the garment is 0 for a shirt, 1 for shorts, 2 for a tight
 * ribbed sock, 3 for the upper of a boot and 4 for a ribbed collar or cuff; -1 is
 * a sleeve and -2 a thermal layer that clings to the arm. `trim` is the second
 * colour of the kit: the side stripe of the shorts and the bands of the socks.
 *
 * The notes stay out here: inside the shader they would travel to every player.
 * - The knit is in metres on the cloth, so a sleeve is as fine as the chest. It is
 *   gone before a stitch is two pixels wide: past that it beats against the screen
 *   in waves. The pinholes of a match shirt run down the flanks and the back.
 * - Shorts lie in the shade of the shirt, with a stripe on the side and a hem
 *   stitched twice; a sock has one broad band and a fine line under it.
 * - `fuzz` is loose fibre catching the light at the edge, as polyester does and
 *   rubber does not. The lining of a collar lies in the shade of the neck.
 * - Sweat soaks the chest, spine and armpits first; mud climbs from below.
 * - Polyester spreads what it reflects. A plastic edge drew white streaks over the
 *   shoulders, a wet shirt shone like a raincoat, and a smooth coat over the folds
 *   was latex: the coat follows them. */
export function applyClothSurface(
  material: THREE.Material,
  state: [number, number, number, number],
  trim?: THREE.Color,
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms["uCloth"] = { value: new THREE.Vector4(...state) };
    shader.uniforms["uClothTrim"] = {
      value: trim ?? new THREE.Color(-1, 0, 0),
    };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vClothUv;\nvarying vec2 vClothLoad;",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      vClothUv = uv;
      vClothLoad = vec2(0.15, position.y);
      #if defined(USE_MORPHTARGETS) && MORPHTARGETS_COUNT == 5
        vClothLoad.x = clamp(morphTargetInfluences[4], 0.0, 1.0);
      #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vClothUv;
varying vec2 vClothLoad;
uniform vec4 uCloth;
uniform vec3 uClothTrim;${CLOTH_CREASE}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      vec2 cloth = vClothUv;
      float load = vClothLoad.x, kind = uCloth.w, legs = clamp(kind, 0.0, 1.0);
      float slack = kind > 1.5 ? 0.0014 : kind < -1.5 ? 0.0012 : kind < 0.0 ? 0.0055 : kind < 0.5 ? 0.0118 : 0.0078;${CLOTH_RELIEF}
      diffuseColor.rgb *= 1.0 - 0.4 * legs * step(kind, 1.5) * smoothstep(0.8, 0.98, cloth.y);
      float hem = 1.0 - smoothstep(0.1, 0.85, legs > 0.5 ? abs(cloth.y - 0.45) : cloth.y);
      float clothSide = abs(fract(cloth.x * 2.0) - 0.5) * 2.0;
      vec2 knit = vec2(cloth.x * (kind < -0.5 ? 0.42 : kind < 0.5 ? 0.98 : kind < 1.5 ? 1.24 : kind < 2.5 ? 0.3 : 0.4), vClothLoad.y);
      float weave = 0.0, seam = 0.0, px = length(fwidth(knit));
      if (kind > 1.5) weave = (0.5 + 0.5 * cos(knit.x * 2200.0)) * (1.0 - smoothstep(0.0009, 0.0021, px));
      else {
        vec2 cell = knit * 2244.0;
        weave = 0.6 * (0.5 + 0.5 * cos(cell.x + cell.y) * cos(cell.x - cell.y)) * (1.0 - smoothstep(0.0003, 0.0007, px));
        cell = knit * vec2(1795.0, 1257.0);
        weave += step(abs(kind), 0.5) * max(smoothstep(0.55, 0.8, clothSide), smoothstep(0.3, 0.8, -sin(6.2832 * cloth.x))) * smoothstep(0.35, 0.8, cos(cell.x) * cos(cell.y)) * (1.0 - smoothstep(0.0005, 0.0011, px));
      }
      if (kind > 0.5 && kind < 1.5) {
        seam = 1.0 - smoothstep(0.0, max(px, 0.0012), clothSide * 0.31 - 0.011);
        weave += 1.6 * step(0.0, uClothTrim.r) * (1.0 - smoothstep(0.0, 0.004, abs(abs(cloth.y - 0.055) - 0.007)));
      }
      if (kind > 1.5 && kind < 2.5) {
        float band = min(abs(cloth.y - 0.87) - 0.034, abs(cloth.y - 0.81) - 0.006);
        seam = 1.0 - smoothstep(0.0, max(fwidth(cloth.y), 0.002), band);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, uClothTrim, seam * step(0.0, uClothTrim.r));
      diffuseColor.rgb *= 1.0 - (kind > 1.5 ? 0.32 : 0.2) * step(0.5, abs(kind - 3.0)) * weave;
      float fuzz = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0) * step(0.5, abs(kind - 3.0));
      diffuseColor.rgb = diffuseColor.rgb * (1.0 + 0.4 * fuzz) + 0.012 * fuzz;
      if (kind > 3.5) diffuseColor.rgb *= 1.0 - 0.55 * smoothstep(1.0, 1.4, cloth.y);
      cloth.x = abs(fract(cloth.x) - 0.5);
      float stain = surfaceNoise(cloth * vec2(15.0, 9.0) + 31.0) * 0.65
        + surfaceNoise(cloth * vec2(47.0, 31.0)) * 0.35;
      float soaked = mix(smoothstep(0.35, 0.95, cloth.y + 0.25 * clothSide), hem, legs);
      soaked = max(uCloth.z, (1.0 - smoothstep(0.3, 0.62, stain - 0.35 * uCloth.y * soaked)) * uCloth.y * soaked);
      float mud = uCloth.x * smoothstep(0.86 - 0.42 * uCloth.x * (0.45 + 0.55 * hem), 0.92, stain + 0.12 * clothSide);
      diffuseColor.rgb *= 1.0 - 0.26 * soaked;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.07, 0.03), 0.72 * mud);
      roughnessFactor = clamp(roughnessFactor + step(0.5, abs(kind - 3.0)) * 0.12 - 0.2 * soaked + 0.1 * mud, abs(kind - 3.0) > 0.5 ? 0.62 : 0.3, 1.0);`,
      )
      .replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>
      if (abs(kind - 3.0) > 0.5) {
        material.specularColor *= 0.45;
        material.specularColorBlended *= 0.45;
        material.specularF90 = 0.22;
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 0.2;
          material.clearcoatRoughness = max(material.clearcoatRoughness, 0.7);
        #endif
      }`,
      )
      .replace(
        "#include <clearcoat_normal_fragment_maps>",
        `#include <clearcoat_normal_fragment_maps>
      #ifdef USE_CLEARCOAT
        if (abs(kind - 3.0) > 0.5) clearcoatNormal = normal;
      #endif`,
      );
  };
  material.customProgramCacheKey = () => "cloth-tailored-v19";
}

/** A sleeve or a glove on the instanced skin material of a distant athlete: a
 * negative colour keeps the light and the pigment of the skin off it. */
export const coveredLimb = (color: THREE.Color) => color.multiplyScalar(-1);

/** The lamps on a surface that light gets into. `soften` declares `wrap`, how far
 * past the terminator each colour still arrives, and `deep`, how much of the
 * brightness that adds is taken back. Red alone reaches the very end, and drew a
 * lipstick line round the neck, so the other two follow it. In the cast shadow of
 * the key light, what is left came through the flesh beside it: the shade of a
 * nose is red before it is dark. Blue falls to 0.64 under a stand, not less, and
 * the 1.6 keeps that shade the colour of the sky. */
function scatteredLight(soften: string): string {
  return THREE.ShaderChunk.lights_physical_pars_fragment.replace(
    /reflectedLight\.directDiffuse ?\+= ?irradiance ?\*/,
    `${soften}
vec3 scatter = max(vec3(0.0), (dot(geometryNormal, directLight.direction) + wrap) / (1.0 + wrap));
scatter.gb=max(scatter.gb,scatter.r*vec2(.42,.32));
#if NUM_DIR_LIGHTS > 0
if(directLight.direction==directionalLights[0].direction)scatter*=mix(vec3(1.25,.92,.82),vec3(1),min(1.,1.6*directLight.color.b/max(directionalLights[0].color.b,.0001)));
#endif
reflectedLight.directDiffuse += scatter * mix(vec3(1.0), sqrt(scatter), deep) * directLight.color *`,
  );
}

/** Strands let light through: a head of hair has no hard terminator. */
export const hairScatter = () =>
  scatteredLight("vec3 wrap = vec3(0.34, 0.27, 0.24); float deep = 0.3;");

/** Value noise in space and, on yzw, its slope. The slope comes from the noise
 * itself: the hardware derivative of a noise is a staircase. The hash works in
 * whole numbers: a sine drew the pores in rows. */
const SKIN_NOISE = `
vec4 skinNoise(vec3 p){
vec3 c=floor(p),f=p-c,u=f*f*(3.-2.*f);
uvec3 k=uvec3(1597334673u,3812015801u,2798796415u),i=uvec3(ivec3(c))*k;
uvec4 h=i.x+i.y+i.z+uvec4(0,k.x,k.y,k.x+k.y),j=h+k.z;
h=(h^h>>15u)*3266489917u;j=(j^j>>15u)*3266489917u;
vec4 a=vec4(h^h>>16u)/4294967296.,b=vec4(j^j>>16u)/4294967296.-a,e=a+b*u.z;
vec2 x=mix(e.xz,e.yw,u.x),z=mix(b.xz,b.yw,u.x);
return vec4(mix(x.x,x.y,u.y),6.*f*(1.-f)*vec3(mix(e.y-e.x,e.w-e.z,u.y),x.y-x.x,mix(z.x,z.y,u.y)));}
float skinSpot(vec2 p,float x,float y,float w,float h){p=(p-vec2(x,y))/vec2(w,h);return exp(-dot(p,p));}
float skinFair(vec3 c){return smoothstep(.04,.4,dot(c,vec3(.3,.6,.1)));}`;

/**
 * Living skin, with no texture, attribute or draw of its own. Everything is
 * placed by what the rig already carries: the resting position in metres, the
 * bone that owns the vertex and the UV of the skull.
 *
 * Light: red travels furthest under the surface, so the terminator warms before
 * it darkens. Melanin keeps that light: a dark skin turns away from the lamp just
 * as softly, in its own colour. Two highlights: a broad one, which keeps some
 * brown on a dark skin, where a grey one is ash, and a narrow film of `oil` on the
 * forehead, the nose and the lips.
 *
 * Colour: a touch of `blood` over what the sculpt bakes in the cheeks and the nose
 * already, a tired `socket`, a duller `muzzle`
 * round the mouth, darker knees, elbows and knuckles (`joint`), and a mottle of a
 * centimetre. `head` is the skull in its own radii, as the sculpt measures it.
 *
 * Relief: `dip` is how its depth in metres slopes along the resting body. Pores of
 * a millimetre (`pit`), creases on the lips, hairs on the limbs and veins on the
 * arms. It fades with `foot`, the size of a pixel on the skin, and a far athlete
 * pays for none of it: what is too small to see still spreads the light, or the
 * sun drew one thin white line down every limb, as on moulded plastic.
 *
 * `vSkinKind` is [cut hairs painted on the geometry, bare skin (see
 * `coveredLimb`), face (2 for an eyelid), joint] and `vSkinRest.w` is 1 on an arm,
 * -1 on a leg and, on a face, how much is lip. The bones are those of
 * `jointSpecs`, and `body-surface.test.ts` holds their numbers.
 */
export function applySkinSurface(material: THREE.Material, wet = 0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms["skinRainWet"] = { value: wet };
    const common = "#include <common>";
    const varyings = `${common}
varying vec2 vSkinSurfaceUv;varying vec4 vSkinKind,vSkinRest;`;
    shader.vertexShader = shader.vertexShader.replace(common, varyings).replace(
      "#include <color_vertex>",
      `#include <color_vertex>
vSkinSurfaceUv = uv;
vSkinKind=vec4(0,1,0,0);
vSkinRest=vec4(position,0);
float lip=0.,plain=1.;
#ifdef USE_COLOR
vSkinKind.x = clamp(1.0 - color.r,0.,1.);
lip=smoothstep(.14,.34,1.-color.g/max(color.r,.01))*smoothstep(.2,.35,color.r);
plain=max(0.,1.-4.*abs(color.g-1.));
#endif
#ifdef USE_INSTANCING_COLOR
vSkinKind.y = step(0.0, dot(instanceColor, vec3(1.0)));
vColor.rgb = abs(vColor.rgb);
#endif
#ifdef USE_SKINNING
float bone=skinIndex.x;
vec3 share=skinWeight.xyz;
bool leg=bone==44.||bone==48.;
vSkinKind.z=bone==4.||bone==7.?1.:bone>9.5&&bone<13.5?2.:0.;
vSkinRest.w=bone>14.5&&bone<25.5?1.:leg?-1.:vSkinKind.z==1.?lip:0.;
if(leg||bone==15.||bone==21.)vSkinKind.w=1.4*share.z*smoothstep(-.02,.03,leg?position.z:-position.z);
else if(bone>26.5&&bone<43.5)vSkinKind.w=4.*plain*share.x*(share.y+share.z)*smoothstep(-.012,0.,-position.z);
#endif`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        common,
        `#define BARE_SKIN
${varyings}
uniform float skinRainWet;${SKIN_NOISE}`,
      )
      .replace(
        "#include <lights_physical_pars_fragment>",
        // Any redder and the edge of the shade is a stripe painted down the leg.
        scatteredLight(`float fair=skinFair(material.diffuseContribution),deep=vSkinKind.y*fair;
vec3 wrap=mix(vec3(.2,.16,.14),vec3(.26,.13,.09),fair)*vSkinKind.y;`),
      )
      .replace(
        "#include <lights_physical_fragment>",
        `vec3 rest=vSkinRest.xyz,rx=dFdx(rest),ry=dFdy(rest),vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition);
float foot=length(rx)+length(ry),bare=vSkinKind.y,joint=vSkinKind.w,fair=skinFair(diffuseColor.rgb);
float near=bare*(1.-smoothstep(.0007,.0016,foot)),mid=bare*(1.-smoothstep(.003,.009,foot));
vec2 head=vec2(abs(rest.x)/.095,vSkinSurfaceUv.y*2.-1.);
head.y*=(.7+.3*head.y*head.y)*1.14;
float lid=step(1.5,vSkinKind.z),face=min(vSkinKind.z,1.)*smoothstep(.01,.05,rest.z)*(1.-lid);
float blood=face*(.14*skinSpot(head,.42,-.22,.22,.17)+.28*skinSpot(head,0.,-.35,.17,.12));
float oil=face*(skinSpot(head,0.,.5,.42,.28)+skinSpot(head,0.,-.2,.13,.28));
float socket=lid+.35*face*skinSpot(head,.35,-.06,.18,.11),muzzle=face*skinSpot(head,0.,-.66,.34,.2);
float lip=face*step(head.y,-.4)*max(0.,vSkinRest.w),limb=vSkinKind.z>0.?0.:vSkinRest.w,grain=0.,pit=0.,hairs=0.,vein=0.;
vec4 n=mid>0.?skinNoise(rest*110.):vec4(.5,0,0,0);
float mottle=(n.x-.5)*mid;
vec3 dip=n.yzw*mid*.011,f=vec3(1050);
if(near>0.){
if(lip>.5)f.yz=vec2(90);
n=skinNoise(rest*f);
grain=(n.x-.5)*near;
float hollow=max(0.,n.x-.38),open=near*(.7+.5*blood+.3*lip);
pit=hollow*hollow*2.6*open;
dip+=n.yzw*f*hollow*open*3.4e-4;
if(limb!=0.)hairs=near*smoothstep(.7,.82,skinNoise((rest+rest.y*vec3(.3,0,.3))*vec3(1000,75,1000)).x);
}
if(limb>0.&&mid>0.){
f=vec3(40,10,40);
n=skinNoise(rest*f+7.);
float off=n.x*10.-5.;
vein=max(0.,1.-off*off)*mid;
dip+=n.yzw*f*vein*off*.007;
vein*=vein;
}
vec3 bx=cross(vy,normal),by=cross(normal,vx);
float turn=dot(vx,bx)*faceDirection;
vec3 bend=sign(turn)*(dot(dip,rx)*bx+dot(dip,ry)*by);
turn=max(abs(turn),1e-12);
normal=normalize(turn*normal+bend);
float stubble=vSkinKind.x*bare;
vec3 tint=mix(vec3(.96,1.01,1.18),vec3(1.,.95,.955),min(1.,3.*fair))
*mix(vec3(1),mix(vec3(1.04,.91,.88),vec3(1.05,.82,.79),fair),blood+.8*mottle+.6*joint)
*(1.-socket*vec3(.13,.18,.14)-muzzle*(1.-lip)*vec3(.09,.08,.06)-joint*.19)
*(1.-pit*vec3(.16,.24,.26))*(1.-.3*fair*hairs)*(1.-vein*fair*vec3(.1,.04,0));
diffuseColor.rgb*=(1.+stubble*grain)*mix(vec3(1),tint,bare);
#include <lights_physical_fragment>
material.roughness=mix(clamp(material.roughness+bare*(.08-.08*near-.12*mottle-oil*(.05+.12*skinRainWet)+.06*blood-.18*lip),.36,1.),1.,stubble);
tint=mix(vec3(1),mix(vec3(.8,.6,.48),vec3(1),fair),bare);
material.specularColor*=tint;
material.specularColorBlended*=tint;
#ifdef USE_CLEARCOAT
clearcoatNormal=normalize(turn*clearcoatNormal+bend);
material.clearcoat*=(1.-stubble)*(.5+1.3*oil*(.6+.4*fair)+2.2*lip+mottle);
material.clearcoatRoughness=max(.2,material.clearcoatRoughness-(oil+lip)*(.05+.12*skinRainWet));
#endif`,
      );
  };
  material.customProgramCacheKey = () => "skin-scatter-v22";
}
