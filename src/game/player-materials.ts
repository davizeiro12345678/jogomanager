// ============================================================================
//  player-materials.ts
//
//  Cache de materiais dos jogadores.
//
//  Cada PlayerRig criava o seu próprio conjunto de materiais (pele, camisa,
//  calção, meião, cabelo, chuteira…). Com 22 atletas em campo isso virava
//  ~200 materiais distintos e, pior, dezenas de programas de shader para o
//  MeshPhysicalMaterial — o que custa compilação no primeiro minuto e memória
//  de GPU o jogo inteiro. Como a aparência só depende de (uniforme, tom de
//  pele, cabelo, chuteira, qualidade), os materiais podem ser compartilhados
//  entre jogadores com a mesma combinação.
//
//  O cache é limitado: uma partida usa poucas dezenas de combinações e as
//  entradas mais antigas são descartadas com dispose() quando o limite estoura.
// ============================================================================

import * as THREE from "three";

import {
  bootGrainNormal,
  gloveLatexNormal,
  hairStrandNormal,
  hairFiberColor,
  hairlineMask,
  jerseyWeaveNormal,
  jerseyRoughness,
  skinPoreNormal,
  skinRoughness,
  sockRibNormal,
  shortsPanelNormal,
  garmentRoughness,
} from "@/game/textures/fabric";
import {
  ktx2,
  needsKtx2ProceduralFallback,
  onKtx2Ready,
  type DetailKtx2Name,
  type TextureName,
} from "@/game/textures/ktx2";
import type { Kit } from "@/game/kits";
import {
  applySurface,
  surfaceFromSteps,
  surfaceKey,
  type SurfaceSteps,
} from "@/game/graphics/player-surface";

/** Degrau neutro: sem suor, sem grama, sem chuva. */
const NEUTRAL_STEPS: SurfaceSteps = { sweat: 0, dirt: 0, wet: 0 };
import { SKIN_TONES } from "@/game/kits";
import { shade, skinShadow } from "@/game/player-model";
import { clothAlbedo, skinAlbedo } from "./player-morphology";

export type MaterialQuality = "alta" | "media" | "baixa";

export interface PlayerLookLike {
  seed?: number;
  skin: string;
  sweat: number;
  hairColor: string;
  bootColor: string;
  bootAccent: string;
  gloveColor: string;
}

export interface PlayerMaterials {
  skin: THREE.Material;
  skinDark: THREE.Material;
  jersey: THREE.Material;
  /** Sleeves and shoulder seams use fabric without the torso's number atlas. */
  jerseyPlain: THREE.Material;
  shorts: THREE.Material;
  socks: THREE.Material;
  trim: THREE.Material;
  hair: THREE.Material;
  boot: THREE.Material;
  bootAccent: THREE.Material;
  sole: THREE.Material;
  glove: THREE.Material;
  /** caneleira em fibra: usada por baixo do meião */
  shin: THREE.Material;
}

const NORMAL_SCALE = new THREE.Vector2(0.55, 0.55);
const SHORTS_NORMAL_SCALE = new THREE.Vector2(0.3, 0.3);
const MAX_ENTRIES = 96;
const cache = new Map<string, PlayerMaterials>();
const textureRefreshers = new Map<PlayerMaterials, () => void>();

/** arredonda o suor para poucos degraus: evita um material por jogador */
const sweatStep = (s: number) => Math.round(Math.max(0, Math.min(1, s)) * 4) / 4;

export function detailTextureNames(
  look: PlayerLookLike,
  kit: Kit,
): [
  DetailKtx2Name,
  DetailKtx2Name,
  DetailKtx2Name,
  DetailKtx2Name,
  DetailKtx2Name,
  DetailKtx2Name,
] {
  const patterns = ["solid", "stripes", "pin", "hoops", "sash", "halves", "checks"];
  const pattern = patterns.includes(kit.pattern) ? kit.pattern : "solid";
  const skinTone = SKIN_TONES.indexOf(look.skin);
  const skinVariant =
    skinTone < 0
      ? "medium"
      : skinTone === 0 || skinTone === 4
        ? "dark"
        : skinTone === 2 || skinTone === 3
          ? "light"
          : "medium";
  const seed = look.seed ?? 0;
  const shortsVariant = ["plain", "mesh", "stitched"][seed % 3] ?? "plain";
  const socksVariant = ["rib", "fine", "heavy"][Math.floor(seed / 3) % 3] ?? "rib";
  const bootVariant = ["leather", "synthetic", "knit"][Math.floor(seed / 9) % 3] ?? "leather";
  return [
    `jersey_${pattern}_normal`,
    `jersey_${pattern}_rough`,
    `shorts_${shortsVariant}_normal`,
    `socks_${socksVariant}_normal`,
    `boot_${bootVariant}_normal`,
    `skin_${skinVariant}_normal`,
  ] as [
    DetailKtx2Name,
    DetailKtx2Name,
    DetailKtx2Name,
    DetailKtx2Name,
    DetailKtx2Name,
    DetailKtx2Name,
  ];
}

function dispose(set: PlayerMaterials) {
  textureRefreshers.delete(set);
  Object.values(set).forEach((m) => m.dispose());
}

const users = new WeakMap<PlayerMaterials, number>();
const retired = new WeakSet<PlayerMaterials>();

function retire(set: PlayerMaterials) {
  if ((users.get(set) ?? 0) > 0) retired.add(set);
  else dispose(set);
}

/** Keep shared materials alive while any mounted rig still draws them.
 * Eviction releases GPU resources only after the last owner leaves, so a
 * cache refresh cannot strip a live uniform. */
export function retainPlayerMaterials(set: PlayerMaterials): () => void {
  users.set(set, (users.get(set) ?? 0) + 1);
  // A cached uniform may be mounted after its previous Canvas released the
  // compressed assets. Refresh only the newly active owner's variants.
  textureRefreshers.get(set)?.();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const count = Math.max(0, (users.get(set) ?? 1) - 1);
    users.set(set, count);
    if (count === 0 && retired.has(set)) {
      retired.delete(set);
      dispose(set);
    }
  };
}

// Keep material identities stable as compressed maps arrive. Replacing the
// whole set also rebuilt the rig's skin and skeleton on every texture event,
// including grass and stadium maps that the athlete never uses.
onKtx2Ready((reset) => {
  for (const [set, refresh] of textureRefreshers) {
    if (reset || (users.get(set) ?? 0) > 0) refresh();
  }
});

type TextureSlot = "normalMap" | "roughnessMap" | "clearcoatNormalMap";

function constantMap(bytes: [number, number, number, number], name: string) {
  const texture = new THREE.DataTexture(new Uint8Array(bytes), 1, 1);
  texture.name = name;
  texture.needsUpdate = true;
  return texture;
}
// Keep high-quality shader features constant before compressed assets arrive.
// Neutral maps preserve the original roughness and flat surface, and share
// eight bytes of pixel data instead of creating more intermediate programs.
const FLAT_NORMAL = constantMap([128, 128, 255, 255], "player-neutral-normal");
const WHITE_ROUGHNESS = constantMap([255, 255, 255, 255], "player-neutral-roughness");

function updateTexture(material: THREE.Material, slot: TextureSlot, texture: THREE.Texture | null) {
  const target = material as THREE.MeshPhysicalMaterial;
  const previous = target[slot];
  if (previous === texture) return;
  target[slot] = texture;
  // Switching an existing map needs only a uniform update. Shader defines
  // change when a map appears/disappears or uses a different UV channel.
  if (Boolean(previous) !== Boolean(texture) || previous?.channel !== texture?.channel) {
    target.needsUpdate = true;
  }
}

/**
 * Keep the material's map defines stable with a neutral one-pixel texture
 * while an immutable KTX2 request is active. The old path painted multiple
 * 128–256px canvas normals during the first render, then immediately replaced
 * them when the compressed asset arrived. A generic KTX2 map is only requested
 * after the selected kit map is known to be unavailable.
 */
function compressedOrFallback(
  primary: TextureName,
  neutral: THREE.Texture,
  procedural?: () => THREE.Texture | null,
  generic?: TextureName,
): THREE.Texture {
  const selected = ktx2(primary);
  if (selected) return selected;
  if (!needsKtx2ProceduralFallback(primary)) return neutral;
  if (generic) {
    const shared = ktx2(generic);
    if (shared) return shared;
    if (!needsKtx2ProceduralFallback(generic)) return neutral;
  }
  return procedural?.() ?? neutral;
}

function playerTextureMaps(hi: boolean, names: ReturnType<typeof detailTextureNames>) {
  const [jerseyNormal, jerseyRough, shortsNormal, socksNormal, bootNormal, skinNormal] = names;
  const weave = hi
    ? compressedOrFallback(jerseyNormal, FLAT_NORMAL, jerseyWeaveNormal, "fiberNormal")
    : null;
  const grain = hi
    ? compressedOrFallback(bootNormal, FLAT_NORMAL, bootGrainNormal, "bootNormal")
    : null;
  return {
    weave,
    rib: hi ? compressedOrFallback(socksNormal, FLAT_NORMAL, sockRibNormal, "sockNormal") : null,
    pores: hi
      ? (ktx2("skinDetailNormal") ??
        compressedOrFallback(skinNormal, FLAT_NORMAL, skinPoreNormal, "skinNormal"))
      : null,
    grain,
    shorts: hi ? compressedOrFallback(shortsNormal, FLAT_NORMAL, shortsPanelNormal) : null,
    shortsRough: hi ? garmentRoughness("shorts") : null,
    socksRough: hi ? garmentRoughness("socks") : null,
    jerseyRough: hi
      ? compressedOrFallback(jerseyRough, WHITE_ROUGHNESS, jerseyRoughness, "fiberRough")
      : null,
    skinRough: hi ? compressedOrFallback("sweatMask", WHITE_ROUGHNESS, skinRoughness) : null,
    // The published hair_normal.ktx2 is a grayscale height field (RGB near
    // 127), not tangent-space normals. Streaming it into normalMap flips the
    // scalp's normals and produces silver bands despite the matte pigment.
    // The versioned replacement is a real tangent-space normal. Keep the
    // shared procedural fallback available while it streams.
    hairNormal: hi ? (ktx2("hairDetailNormal") ?? hairStrandNormal() ?? FLAT_NORMAL) : null,
    // Fine fibres retain a broad response even when an old compressed
    // roughness asset contains near-black channels from an earlier bake.
    hairRough: hi ? garmentRoughness("shorts") : null,
    bootRough: hi ? compressedOrFallback("bootRough", WHITE_ROUGHNESS) : null,
    shinNormal: hi ? compressedOrFallback("shinNormal", FLAT_NORMAL) : null,
    shinRough: hi ? compressedOrFallback("shinRough", WHITE_ROUGHNESS) : null,
    sweatNormal: hi ? compressedOrFallback("sweatNormal", FLAT_NORMAL) : null,
  };
}

function refreshPlayerTextureMaps(
  set: PlayerMaterials,
  hi: boolean,
  maps: ReturnType<typeof playerTextureMaps>,
) {
  updateTexture(set.jerseyPlain, "normalMap", maps.weave);
  updateTexture(set.jerseyPlain, "roughnessMap", maps.jerseyRough);
  updateTexture(set.jerseyPlain, "clearcoatNormalMap", maps.sweatNormal);
  updateTexture(set.hair, "normalMap", maps.hairNormal);
  updateTexture(set.boot, "normalMap", maps.grain);
  updateTexture(set.sole, "normalMap", maps.grain);
  updateTexture(set.shin, "normalMap", maps.shinNormal);
  if (!hi) return;
  updateTexture(set.skin, "normalMap", maps.pores);
  updateTexture(set.skin, "roughnessMap", maps.skinRough);
  updateTexture(set.skin, "clearcoatNormalMap", maps.sweatNormal);
  updateTexture(set.jersey, "normalMap", maps.weave);
  updateTexture(set.jersey, "roughnessMap", maps.jerseyRough);
  updateTexture(set.jersey, "clearcoatNormalMap", maps.sweatNormal);
  updateTexture(set.shorts, "normalMap", maps.shorts);
  updateTexture(set.shorts, "roughnessMap", maps.shortsRough);
  updateTexture(set.socks, "normalMap", maps.rib);
  updateTexture(set.socks, "roughnessMap", maps.socksRough);
  updateTexture(set.hair, "roughnessMap", maps.hairRough);
  updateTexture(set.boot, "roughnessMap", maps.bootRough);
  updateTexture(set.boot, "clearcoatNormalMap", maps.grain);
  updateTexture(set.shin, "roughnessMap", maps.shinRough);
  updateTexture(set.glove, "normalMap", gloveLatexNormal());
}

/** Garment-local UVs and native morph weight: no per-player material/uniform.
 * The sleeve and jersey share this program, while untouched anchors stay quiet. */
function applyCreaseSurface(material: THREE.Material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec2 vCreaseUv;\nvarying float vCreaseLoad;",
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vCreaseUv = uv;
      vCreaseLoad = 0.15;
      #if defined(USE_MORPHTARGETS) && MORPHTARGETS_COUNT > 4
        vCreaseLoad = clamp(morphTargetInfluences[4], 0.0, 1.0);
      #endif`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec2 vCreaseUv;\nvarying float vCreaseLoad;",
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      float creasePhase = (vCreaseUv.y + vCreaseUv.x * 0.64) * 31.4159;
      float creaseAnchor = sin(clamp(vCreaseUv.y, 0.0, 1.0) * 3.14159);
      float sidePanel=abs(fract(vCreaseUv.x*2.0)-0.5)*2.0;
      creasePhase += 2.8*sidePanel+1.6*sin(5.0*vCreaseUv.y);
      float creaseLoad = (0.16*sidePanel + vCreaseLoad) * creaseAnchor * creaseAnchor;
      creaseLoad *= 1.0-smoothstep(0.48,1.45,fwidth(creasePhase));
      vec3 creaseTangent = dFdx(-vViewPosition);
      creaseTangent /= max(0.001, length(creaseTangent));
      normal = normalize(normal + creaseTangent * cos(creasePhase) * creaseLoad * 0.052);
      diffuseColor.rgb *= 1.0 - pow(max(0.0, sin(creasePhase)), 7.0) * creaseLoad * 0.072;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      float fabricRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.8);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * fabricRim * 0.095;`,
    );
  };
  material.customProgramCacheKey = () => "jersey-anatomical-crease-v9";
}

/** Wet facial highlights + pre-integrated wrap subsurface scattering (SSS) for lifelike skin.
 * UVs match the head's nonuniform anatomical grid; the rest of the skin gets
 * warm terminator wrap scatter and restrained moisture response. No new maps or materials. */
function applyWetSkinSurface(material: THREE.Material, wet: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms["skinRainWet"] = { value: wet };
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec2 vSkinSurfaceUv;",
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvSkinSurfaceUv = uv;",
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec2 vSkinSurfaceUv;\nuniform float skinRainWet;",
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_physical_fragment>",
      `#include <lights_physical_fragment>
      float faceFront = 1.0 - smoothstep(0.08, 0.24, min(vSkinSurfaceUv.x, 1.0 - vSkinSurfaceUv.x));
      float faceTZone = faceFront * (exp(-pow(abs((vSkinSurfaceUv.y - 0.72) / 0.13), 2.0))
        + 0.75 * exp(-pow(abs((vSkinSurfaceUv.y - 0.48) / 0.11), 2.0)));
      // Subtle oily-zone specular contrast on forehead/nose/cheekbones even when dry.
      material.roughness = max(0.34, material.roughness - faceTZone * (0.07 + skinRainWet * 0.16));
      #ifdef USE_CLEARCOAT
        material.clearcoatRoughness = max(0.16, material.clearcoatRoughness - faceTZone * (0.08 + skinRainWet * 0.16));
      #endif`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      // Pre-integrated warm hemoglobin SSS across both the direct light terminator
      // and grazing silhouettes (nose bridge, ears, cheekbones, jaw and fingers).
      vec3 skinView = normalize(vViewPosition);
      float sssNdotV = clamp(dot(normal, skinView), 0.0, 1.0);
      float sssGrazing = pow(1.0 - sssNdotV, 2.2);
      float directLuma = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
      float indirectLuma = dot(reflectedLight.indirectDiffuse, vec3(0.299, 0.587, 0.114));
      // Bell curve peaking right across the diffuse shadow terminator.
      // Squared by hand: pow() of a negative base is undefined and may be NaN.
      float terminatorOffset = (directLuma - 0.18) / 0.22;
      float terminatorBand = exp(-terminatorOffset * terminatorOffset);
      vec3 sssTint = vec3(1.0, 0.36, 0.19);
      reflectedLight.directDiffuse += diffuseColor.rgb * sssTint
        * terminatorBand * min(0.16, 0.045 + indirectLuma * 0.18);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * sssTint
        * sssGrazing * min(0.14, 0.035 + indirectLuma * 0.18);`,
    );
  };
  material.customProgramCacheKey = () => "skin-rain-micro-specular-v9";
}

/** Tangent-aligned Kajiya-Kay dual-lobe anisotropic hair shader.
 * Gives jet-black, brown, and blonde hair crisp silky strand-bundle highlights
 * without crushing dark hair into a flat matte swim-cap silhouette. */
function applyHairAnisotropy(material: THREE.Material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec2 vHairAnisoUv;\nvarying vec3 vHairViewPos;",
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nvHairAnisoUv = uv;",
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvHairViewPos = -mvPosition.xyz;",
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nvarying vec2 vHairAnisoUv;\nvarying vec3 vHairViewPos;",
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>
      vec3 hView = normalize(vViewPosition);
      // Approximate hair strand tangent flowing vertically along UV v.
      vec3 hairUp = vec3(0.0, 1.0, 0.0);
      vec3 hairT = normalize(hairUp - normal * dot(hairUp, normal) + vec3(0.0001, 0.001, 0.0));
      float strandBreakup =
        0.55 +
        0.28 * sin(vHairAnisoUv.x * 94.247 + sin(vHairAnisoUv.y * 12.566) * 0.9) +
        0.17 * cos(vHairAnisoUv.x * 213.628 - vHairAnisoUv.y * 9.424);
      float strandShift = (strandBreakup - 0.5) * 0.14;
      vec3 keyDir = normalize(vec3(-0.36, 0.78, 0.51));
      vec3 rimDir = normalize(vec3(0.55, 0.48, -0.68));
      vec3 hKey = normalize(keyDir + hView);
      vec3 hRim = normalize(rimDir + hView);
      // Primary white-warm anisotropic sheen shifted slightly toward root.
      vec3 tPrimary = normalize(hairT + normal * (-0.08 + strandShift));
      float tdH1 = dot(tPrimary, hKey);
      float sinTH1 = sqrt(max(0.0, 1.0 - tdH1 * tdH1));
      float primaryLobe = pow(sinTH1, 46.0) * smoothstep(-0.15, 0.35, dot(normal, keyDir));
      // Secondary warm tinted scatter shifted toward tips.
      vec3 tSecondary = normalize(hairT + normal * (0.14 + strandShift * 0.7));
      float tdH2 = dot(tSecondary, hKey);
      float sinTH2 = sqrt(max(0.0, 1.0 - tdH2 * tdH2));
      float secondaryLobe = pow(sinTH2, 18.0) * smoothstep(-0.2, 0.3, dot(normal, keyDir));
      // Back-rim anisotropic kicker along the silhouette.
      float tdHRim = dot(tPrimary, hRim);
      float sinTHRim = sqrt(max(0.0, 1.0 - tdHRim * tdHRim));
      float hairNdotV = clamp(dot(normal, hView), 0.0, 1.0);
      float hairRim = pow(1.0 - hairNdotV, 2.1) * (0.45 + 0.55 * pow(sinTHRim, 14.0));
      vec3 primaryCol = mix(vec3(0.28, 0.26, 0.25), diffuseColor.rgb * 0.8 + vec3(0.24), 0.45);
      vec3 secondaryCol = diffuseColor.rgb * 1.15 + vec3(0.09, 0.065, 0.045);
      reflectedLight.directSpecular +=
        (primaryCol * primaryLobe * 0.26 + secondaryCol * secondaryLobe * 0.14) * strandBreakup;
      reflectedLight.indirectSpecular +=
        (diffuseColor.rgb * 0.55 + vec3(0.17, 0.15, 0.14)) * hairRim * (0.14 + 0.10 * strandBreakup);`,
    );
  };
  material.customProgramCacheKey = () => "hair-aniso-strand-v3";
}

/**
 * Devolve (e memoriza) o conjunto de materiais de um jogador.
 * `tex` é a textura do uniforme, que já vem de um cache próprio em kits.ts.
 */
export function playerMaterials(
  look: PlayerLookLike,
  kit: Kit,
  tex: THREE.Texture | null,
  quality: MaterialQuality,
  surface?: SurfaceSteps,
): PlayerMaterials {
  const sweat = sweatStep(look.sweat);
  const detailNames = detailTextureNames(look, kit);
  const [
    jerseyNormalName,
    jerseyRoughName,
    shortsNormalName,
    socksNormalName,
    bootNormalName,
    skinNormalName,
  ] = detailNames;
  const key = [
    quality,
    look.skin,
    sweat,
    look.hairColor,
    look.bootColor,
    look.bootAccent,
    look.gloveColor,
    kit.base,
    kit.shorts,
    kit.socks,
    kit.detail,
    kit.pattern,
    tex?.uuid ?? "-",
    // suor/grama/chuva entram na chave: é o que faz a camisa sujar durante a
    // partida sem que nenhum atleta ganhe material próprio (3 × 3 × 2 no máximo)
    surfaceKey((quality === "baixa" ? undefined : surface) ?? NEUTRAL_STEPS),
    ...(quality === "alta"
      ? [
          jerseyNormalName,
          jerseyRoughName,
          shortsNormalName,
          socksNormalName,
          bootNormalName,
          skinNormalName,
        ]
      : [bootNormalName]),
  ].join("|");

  const hit = cache.get(key);
  if (hit) {
    // LRU simples: reinsere para marcar como recente
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }

  const hi = quality === "alta";
  // Preferimos sempre o mapa KTX2 (1024², comprimido na GPU); o canvas
  // procedural continua como rede de segurança até o download terminar.
  const maps = playerTextureMaps(hi, detailNames);
  const {
    weave,
    rib,
    pores,
    grain,
    jerseyRough,
    skinRough,
    hairNormal,
    hairRough,
    bootRough,
    shinNormal,
    shinRough,
    sweatNormal,
  } = maps;

  // The selected immutable detail map and its finish describe the same shoe.
  // Knit uppers must not receive the lacquer used for synthetic boots. This
  // changes existing uniforms only: no new shader feature, map, mesh or draw.
  const knitBoot = bootNormalName === "boot_knit_normal";
  const syntheticBoot = bootNormalName === "boot_synthetic_normal";
  const bootFinish = knitBoot
    ? { roughness: 0.78, clearcoat: 0.025, coatRoughness: 0.72, normal: 0.28 }
    : syntheticBoot
      ? { roughness: 0.43, clearcoat: 0.2, coatRoughness: 0.4, normal: 0.34 }
      : { roughness: 0.59, clearcoat: 0.12, coatRoughness: 0.54, normal: 0.24 };

  const set: PlayerMaterials = {
    skin: hi
      ? new THREE.MeshPhysicalMaterial({
          color: skinAlbedo(look.skin),
          vertexColors: true,
          roughness: 0.82 - sweat * 0.12,
          normalMap: pores,
          roughnessMap: skinRough,
          normalScale: new THREE.Vector2(0.22, 0.22),
          clearcoat: 0.02 + sweat * 0.07,
          clearcoatRoughness: 0.7 - sweat * 0.14,
          // gotas de suor: só o verniz recebe o relevo, a pele continua macia
          clearcoatNormalMap: sweatNormal,
          clearcoatNormalScale: new THREE.Vector2(0.25 + sweat * 0.75, 0.25 + sweat * 0.75),
          envMapIntensity: 0.46,

          sheen: 0.22,
          sheenRoughness: 0.68,
          // tom avermelhado do sangue sob a pele: imita o espalhamento sub-superficial
          // sem o custo de transmissão — a borda do rosto/braço fica "viva".
          sheenColor: new THREE.Color(skinAlbedo(look.skin)).lerp(new THREE.Color("#f0b8a8"), 0.45),
          specularIntensity: 0.26 + sweat * 0.12,
          specularColor: new THREE.Color("#fff1e4"),
        })
      : new THREE.MeshStandardMaterial({
          color: skinAlbedo(look.skin),
          vertexColors: true,
          roughness: 0.87,
          envMapIntensity: 0.55,
        }),
    skinDark: new THREE.MeshStandardMaterial({
      color: skinShadow(look.skin),
      roughness: 0.72,
    }),
    jersey: hi
      ? new THREE.MeshPhysicalMaterial({
          color: tex ? 0xffffff : clothAlbedo(kit.base),
          vertexColors: true,
          map: tex,
          normalMap: weave,
          roughnessMap: jerseyRough,
          normalScale: new THREE.Vector2(0.38, 0.38),
          roughness: 0.94 - sweat * 0.12,
          envMapIntensity: 0.54,
          clearcoat: sweat * 0.14,
          clearcoatRoughness: 0.64,
          clearcoatNormalMap: sweatNormal,
          clearcoatNormalScale: new THREE.Vector2(0.2 + sweat * 0.55, 0.2 + sweat * 0.55),
          sheen: 0.33,
          sheenRoughness: 0.76,
          sheenColor: new THREE.Color(shade(kit.base, 0.4)),
        })
      : new THREE.MeshStandardMaterial({
          color: tex ? 0xffffff : clothAlbedo(kit.base),
          vertexColors: true,
          map: tex,
          roughness: 0.85,
        }),
    jerseyPlain: new (hi ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({
      color: clothAlbedo(kit.pattern === "sleeves" ? kit.detail : kit.base),
      vertexColors: true,
      roughness: 0.96 - sweat * 0.1,
      normalMap: weave,
      roughnessMap: jerseyRough,
      normalScale: new THREE.Vector2(hi ? 0.38 : 0.22, hi ? 0.38 : 0.22),
      envMapIntensity: 0.54,
      ...(hi
        ? {
            clearcoat: sweat * 0.14,
            clearcoatRoughness: 0.64,
            clearcoatNormalMap: sweatNormal,
            clearcoatNormalScale: new THREE.Vector2(0.2 + sweat * 0.55, 0.2 + sweat * 0.55),
            sheen: 0.33,
            sheenRoughness: 0.76,
            sheenColor: new THREE.Color(
              shade(kit.pattern === "sleeves" ? kit.detail : kit.base, 0.4),
            ),
          }
        : {}),
    }),
    shorts: hi
      ? new THREE.MeshPhysicalMaterial({
          color: (() => {
            const c = new THREE.Color(clothAlbedo(kit.shorts));
            const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
            if (lum > 0.8) c.multiplyScalar(0.84);
            return c;
          })(),
          vertexColors: true,
          roughness: 0.93,
          normalMap: maps.shorts,
          roughnessMap: maps.shortsRough,
          normalScale: SHORTS_NORMAL_SCALE,
          envMapIntensity: 0.36,
          sheen: 0.44,
          sheenRoughness: 0.8,
          sheenColor: new THREE.Color(shade(kit.shorts, 0.35)),
        })
      : new THREE.MeshStandardMaterial({
          color: clothAlbedo(kit.shorts),
          roughness: 0.86,
          vertexColors: true,
        }),
    socks: hi
      ? new THREE.MeshPhysicalMaterial({
          color: clothAlbedo(kit.socks),
          roughness: 0.92,
          normalMap: rib,
          roughnessMap: maps.socksRough,
          normalScale: NORMAL_SCALE,
          sheen: 0.6,
          sheenRoughness: 0.8,
          sheenColor: new THREE.Color(shade(kit.socks, 0.45)),
        })
      : new THREE.MeshStandardMaterial({ color: clothAlbedo(kit.socks), roughness: 0.9 }),
    trim: new THREE.MeshStandardMaterial({
      color: clothAlbedo(kit.detail),
      roughness: hi ? 0.86 : 0.8,
    }),
    hair: hi
      ? new THREE.MeshPhysicalMaterial({
          color: look.hairColor,
          vertexColors: true,
          map: hairFiberColor("#ffffff"),
          alphaMap: hairlineMask(),
          // Keep the wisps present at the hairline. A high alpha cutoff made
          // the shared shell read as a hard, glossy helmet in portrait views.
          alphaTest: 0.19,
          alphaToCoverage: true,
          roughness: 0.9,
          // Fibres break the highlight into small strands instead of one broad
          // plastic reflection, with no extra material or geometry.
          normalMap: hairNormal,
          roughnessMap: hairRough,
          normalScale: new THREE.Vector2(0.18, 0.3),
          metalness: 0,
          clearcoat: 0,
          clearcoatRoughness: 0.82,
          sheen: 0.12,
          sheenRoughness: 0.76,
          sheenColor: new THREE.Color(shade(look.hairColor, 0.58)),
          specularIntensity: 0.098,
          envMapIntensity: 0.28,
        })
      : new THREE.MeshStandardMaterial({
          color: look.hairColor,
          vertexColors: true,
          roughness: 0.9,
          normalMap: hairNormal,
          normalScale: new THREE.Vector2(0.09, 0.15),
          metalness: 0,
          envMapIntensity: 0.14,
        }),
    boot: hi
      ? new THREE.MeshPhysicalMaterial({
          color: look.bootColor,
          roughness: bootFinish.roughness,
          normalMap: grain,
          roughnessMap: bootRough,
          normalScale: new THREE.Vector2(bootFinish.normal, bootFinish.normal),
          metalness: 0,
          clearcoat: bootFinish.clearcoat,
          clearcoatRoughness: bootFinish.coatRoughness,
          clearcoatNormalMap: grain,
          clearcoatNormalScale: new THREE.Vector2(0.24, 0.24),
        })
      : new THREE.MeshStandardMaterial({
          color: look.bootColor,
          roughness: bootFinish.roughness,
          normalMap: grain,
          metalness: 0,
        }),
    bootAccent: hi
      ? new THREE.MeshPhysicalMaterial({
          color: look.bootAccent,
          roughness: 0.32,
          clearcoat: 0.42,
          clearcoatRoughness: 0.2,
        })
      : new THREE.MeshStandardMaterial({ color: look.bootAccent, roughness: 0.4 }),
    sole: new THREE.MeshStandardMaterial({
      color: shade(look.bootColor, -0.55),
      roughness: 0.6,
      normalMap: grain,
    }),
    // caneleira: casca rígida com trama de fibra, sempre mais lisa que o meião
    shin: new THREE.MeshStandardMaterial({
      color: shade(kit.socks, 0.18),
      roughness: hi ? 0.35 : 0.5,
      normalMap: shinNormal,
      ...(hi
        ? {
            roughnessMap: shinRough,
            normalScale: new THREE.Vector2(0.7, 0.7),
            metalness: 0.06,
          }
        : {}),
    }),
    glove: hi
      ? new THREE.MeshPhysicalMaterial({
          color: look.gloveColor,
          vertexColors: true,
          roughness: 0.69,
          normalMap: gloveLatexNormal(),
          normalScale: new THREE.Vector2(0.22, 0.22),
          clearcoat: 0.1 + sweat * 0.12,
          clearcoatRoughness: 0.52,
          sheen: 0.08,
          sheenRoughness: 0.8,
        })
      : new THREE.MeshStandardMaterial({
          color: look.gloveColor,
          roughness: 0.7,
          vertexColors: true,
        }),
  };

  if (hi) {
    applyCreaseSurface(set.jersey);
    applyCreaseSurface(set.jerseyPlain);
    applyWetSkinSurface(set.skin, surface ? surfaceFromSteps(surface).wet : 0);
    applyHairAnisotropy(set.hair);
  }
  // Superfície da partida: suor, grama e chuva em cima dos materiais já
  // criados. Só escalares — nenhuma recompilação de shader, nenhum upload.
  if (surface && quality !== "baixa") {
    const state = surfaceFromSteps(surface);
    applySurface(set.skin, { ...state, sweat: Math.min(1, state.sweat * 1.25) }, "skin");
    applySurface(set.jersey, state);
    applySurface(set.jerseyPlain, state);
    applySurface(set.shorts, state);
    applySurface(set.socks, { ...state, dirt: state.dirt * 1.4 });
    applySurface(set.trim, state);
    applySurface(set.shin, state);
  }

  textureRefreshers.set(set, () =>
    refreshPlayerTextureMaps(set, hi, playerTextureMaps(hi, detailNames)),
  );
  cache.set(key, set);
  if (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) {
      const victim = cache.get(oldest);
      cache.delete(oldest);
      if (victim) retire(victim);
    }
  }
  return set;
}
