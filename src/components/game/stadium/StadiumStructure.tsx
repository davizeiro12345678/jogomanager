import { crowdSeatVariation } from "@/game/stadium-visual-calibration";
import { stadiumCrowdSeatPosition } from "@/game/crowd-seat-position";
/** Stadium architecture, grandstands, crowds and signage.
 * Geometry and resource lifecycles are isolated from match broadcast logic.
 */
import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";
import type { SupporterMatchday } from "@/game/career-world-types";
import { censusRef } from "@/game/scene-census";
import { stadiumMaterials, type StadiumFamilySpec } from "@/game/stadium-family";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { TimeOfDay } from "@/game/matchday";
import { stadiumBackgroundMaterial } from "@/game/stadium-background-material";
import {
  STADIUM_AISLE_WIDTH,
  stadiumAisleCenters,
  stadiumSeatFront,
} from "@/game/stadium-structure";
import { bakeStadiumTierGeometry } from "@/game/stadium-tier-baked";
import { stadiumTierInstances, type StadiumTierInstance } from "@/game/stadium-tier-instances";
import { ktx2, needsKtx2ProceduralFallback, onKtx2Ready } from "@/game/textures/ktx2";
import { useVisual } from "@/game/visual-settings";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Quality } from "../Stadium3D";
import { ArenaArchitecture } from "./ArenaArchitecture";
import { BowlStands } from "./BowlStands";
import { CrowdLod } from "./CrowdLod";
import { StaticBatch } from "./StaticBatch";
import {
  concreteAlbedo,
  concreteRoughness,
  retainSeatsTexture,
  seatsTexture,
} from "./textures/concrete";
import { STADIUM_SEATS_PER_TILE } from "@/game/stadium-seat-palette";
import { Banners, CrowdBackdrop, CrowdFlags } from "./StadiumCrowdDecor";
import { StadiumRoof } from "./StadiumRoof";

function constantMap(
  bytes: [number, number, number, number],
  name: string,
  colorSpace: THREE.ColorSpace = THREE.NoColorSpace,
) {
  const texture = new THREE.DataTexture(new Uint8Array(bytes), 1, 1);
  texture.name = name;
  texture.colorSpace = colorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const NEUTRAL_CONCRETE_ALBEDO = constantMap(
  [106, 113, 120, 255],
  "concrete-neutral-albedo",
  THREE.SRGBColorSpace,
);
const FLAT_CONCRETE_NORMAL = constantMap([128, 128, 255, 255], "concrete-neutral-normal");
const WHITE_CONCRETE_ROUGHNESS = constantMap([255, 255, 255, 255], "concrete-neutral-roughness");

function resolveConcreteMaps(high: boolean, physical: boolean) {
  const compressedMap = high ? ktx2("concreteAlbedo") : null;
  const compressedRough = high && physical ? ktx2("concreteRough") : null;
  const compressedNormal = high && physical ? ktx2("concreteDetailNormal") : null;
  const map =
    compressedMap ??
    (!high || needsKtx2ProceduralFallback("concreteAlbedo")
      ? concreteAlbedo()
      : NEUTRAL_CONCRETE_ALBEDO);
  const rough = !physical
    ? null
    : (compressedRough ??
      (!high || needsKtx2ProceduralFallback("concreteRough")
        ? concreteRoughness()
        : WHITE_CONCRETE_ROUGHNESS));
  const normal = !high || !physical ? null : (compressedNormal ?? FLAT_CONCRETE_NORMAL);
  return { map, rough, normal };
}

function assignClonedTexture(
  material: THREE.MeshStandardMaterial,
  slot: "map" | "roughnessMap" | "normalMap",
  source: THREE.Texture | null,
  repeat: number,
  owned: Set<THREE.Texture>,
) {
  const previous = material[slot];
  if (
    previous &&
    previous.userData["sourceTexture"] === source &&
    previous.repeat.x === repeat &&
    previous.repeat.y === repeat * 0.4
  ) {
    return;
  }
  let next: THREE.Texture | null = null;
  if (source) {
    if (
      source === NEUTRAL_CONCRETE_ALBEDO ||
      source === FLAT_CONCRETE_NORMAL ||
      source === WHITE_CONCRETE_ROUGHNESS
    ) {
      next = source;
    } else {
      next = source.clone();
      next.userData["sourceTexture"] = source;
      next.repeat.set(repeat, repeat * 0.4);
      next.needsUpdate = true;
      owned.add(next);
    }
  }
  material[slot] = next;
  if (previous && owned.delete(previous)) previous.dispose();
  if (Boolean(previous) !== Boolean(next) || previous?.channel !== next?.channel) {
    material.needsUpdate = true;
  }
}

function useConcrete(
  color = "#6d747b",
  repeat = 6,
  high = false,
  physical = high,
  albedoLift = 0.82,
) {
  const ownedRef = useRef(new Set<THREE.Texture>());
  const material = useMemo(() => {
    const owned = new Set<THREE.Texture>();
    const { map, rough, normal } = resolveConcreteMaps(high, physical);
    const m = new THREE.MeshStandardMaterial({
      // Albedo already contains concrete pigmentation. Multiplying it by a
      // second dark grey crushed all panel detail, especially on the stairs.
      color: map ? new THREE.Color(color).lerp(new THREE.Color("#ffffff"), albedoLift) : color,
      roughness: 0.96,
      metalness: 0.02,
    });
    assignClonedTexture(m, "map", map, repeat, owned);
    assignClonedTexture(m, "roughnessMap", rough, repeat, owned);
    assignClonedTexture(m, "normalMap", normal, repeat, owned);
    if (normal) m.normalScale.set(0.24, 0.24);
    m.userData["ownedTextures"] = owned;
    return m;
  }, [color, repeat, high, physical, albedoLift]);
  useEffect(() => {
    const owned =
      (material.userData["ownedTextures"] as Set<THREE.Texture> | undefined) ?? ownedRef.current;
    const refresh = () => {
      const { map, rough, normal } = resolveConcreteMaps(high, physical);
      assignClonedTexture(material, "map", map, repeat, owned);
      assignClonedTexture(material, "roughnessMap", rough, repeat, owned);
      assignClonedTexture(material, "normalMap", normal, repeat, owned);
      if (normal) material.normalScale.set(0.24, 0.24);
    };
    refresh();
    return onKtx2Ready(refresh);
  }, [material, repeat, high, physical]);
  useEffect(
    () => () => {
      const owned = material.userData["ownedTextures"] as Set<THREE.Texture> | undefined;
      if (owned) {
        for (const t of owned) t.dispose();
        owned.clear();
      }
      material.dispose();
    },
    [material],
  );
  return material;
}

/** Three meshes replace the former tiers' hidden source hierarchy. Instances
 * are immutable after layout; bounds are computed once for camera culling. */
function TierInstances({
  geometry,
  material,
  placements,
  receiveShadow = false,
  batching,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  placements: StadiumTierInstance[];
  receiveShadow?: boolean;
  batching: "instanced" | "merged" | "legacy";
}) {
  const baked = useMemo(
    () => (batching === "merged" ? bakeStadiumTierGeometry(geometry, placements) : null),
    [batching, geometry, placements],
  );
  useEffect(() => () => baked?.dispose(), [baked]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = ref.current;
    return () => mesh?.dispose();
  }, [geometry, material, placements.length]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const transform = new THREE.Object3D();
    placements.forEach((placement, index) => {
      transform.position.fromArray(placement.position);
      transform.scale.fromArray(placement.scale);
      transform.rotation.set(0, placement.rotationY, 0);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    mesh.count = placements.length;
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
  }, [geometry, material, placements]);
  if (batching === "merged")
    return (
      <mesh geometry={baked!} material={material} receiveShadow={receiveShadow} dispose={null} />
    );
  if (batching === "legacy")
    return (
      <group>
        {placements.map((placement, index) => (
          <mesh
            key={index}
            geometry={geometry}
            material={material}
            position={placement.position}
            scale={placement.scale}
            rotation={[0, placement.rotationY, 0]}
            receiveShadow={receiveShadow}
            dispose={null}
          />
        ))}
      </group>
    );
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, Math.max(1, placements.length)]}
      receiveShadow={receiveShadow}
      dispose={null}
    />
  );
}

function Tiers({
  rings,
  homeColor,
  awayColor,
  high,
  night,
  family,
}: {
  rings: number;
  homeColor: string;
  awayColor: string;
  high: boolean;
  night: boolean;
  family: StadiumFamilySpec;
}) {
  const sceneTier = useRuntimeSceneBudget().tier;
  const physical =
    sceneTier === "cinema" ||
    (typeof location !== "undefined" &&
      location.pathname.endsWith("/graphics-benchmark.html") &&
      new URLSearchParams(location.search).get("backgroundLighting") === "legacy");
  // All profiles (including cinema) default to instanced placements (3 draws)
  // rather than mounting 748 legacy authoring meshes. Keep ?tierBatch=legacy
  // query override available for A/B debugging.
  const requestedBatch =
    typeof location !== "undefined" ? new URLSearchParams(location.search).get("tierBatch") : null;
  const batching =
    requestedBatch === "instanced" || requestedBatch === "merged" || requestedBatch === "legacy"
      ? requestedBatch
      : "instanced";
  const lenX = FIELD_X * 2 + 30;
  const lenZ = FIELD_Z * 2 + 34;
  const physicalConcrete = useConcrete(
    night ? family.concreteNight : family.concreteDay,
    10,
    high,
    physical,
    // Treads sit under several thousand feet. At wall brightness their edges
    // ruled a pale line across every row and flattened the crowd.
    0.42,
  );
  const concrete = useMemo(
    () => (physical ? physicalConcrete : stadiumBackgroundMaterial(physicalConcrete)),
    [physical, physicalConcrete],
  );
  useEffect(() => {
    if (concrete === physicalConcrete) return undefined;
    const sync = () => {
      if (concrete.map !== physicalConcrete.map) {
        const prev = concrete.map;
        concrete.map = physicalConcrete.map;
        if (Boolean(prev) !== Boolean(concrete.map) || prev?.channel !== concrete.map?.channel) {
          concrete.needsUpdate = true;
        }
      }
    };
    const unsubscribe = onKtx2Ready(() => queueMicrotask(sync));
    sync();
    return unsubscribe;
  }, [concrete, physicalConcrete]);
  useEffect(
    () => () => {
      if (concrete !== physicalConcrete) concrete.dispose();
    },
    [concrete, physicalConcrete],
  );
  const chairFront = useMemo(
    () => stadiumSeatFront(lenX, 1.2, stadiumAisleCenters(FIELD_X)),
    [lenX],
  );
  useEffect(() => () => chairFront.dispose(), [chairFront]);

  const seatTexture = useMemo(() => seatsTexture(homeColor, awayColor), [homeColor, awayColor]);
  useEffect(() => retainSeatsTexture(seatTexture), [seatTexture]);
  const seatMat = useMemo(() => {
    const t = seatTexture;
    const m = physical
      ? new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.82 })
      : new THREE.MeshLambertMaterial({ color: "#ffffff" });
    if (t) {
      const c = t.clone();
      c.needsUpdate = true;
      // A dedicated single-row atlas gives ~55cm chairs on this 1.2m riser.
      // Its horizontal repeat is derived from metres, never from tier count.
      c.repeat.set(lenX / (STADIUM_SEATS_PER_TILE * 0.55), 1);
      m.map = c;
    } else {
      m.color = new THREE.Color(homeColor);
    }
    return m;
  }, [homeColor, lenX, physical, seatTexture]);
  const seatMatSide = useMemo(() => {
    const c = seatMat.clone();
    if (c.map) {
      const t = c.map.clone();
      t.needsUpdate = true;
      t.repeat.set(lenZ / (STADIUM_SEATS_PER_TILE * 0.55), 1);
      c.map = t;
    }
    return c;
  }, [seatMat, lenZ]);
  useEffect(() => {
    if (!seatTexture) return;
    const seatTint = night ? "#9aa9bc" : "#e6eaee";
    (seatMat as THREE.MeshStandardMaterial).color.set(seatTint);
    (seatMatSide as THREE.MeshStandardMaterial).color.set(seatTint);
  }, [seatMat, seatMatSide, seatTexture, night]);
  useEffect(
    () => () => {
      seatMat.map?.dispose();
      seatMatSide.map?.dispose();
      seatMat.dispose();
      seatMatSide.dispose();
    },
    [seatMat, seatMatSide],
  );

  const placements = useMemo(() => stadiumTierInstances(rings, FIELD_X, FIELD_Z), [rings]);
  const concreteGeometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const endGeometry = useMemo(() => new THREE.PlaneGeometry(lenZ, 1.2), [lenZ]);
  useEffect(
    () => () => {
      concreteGeometry.dispose();
      endGeometry.dispose();
    },
    [concreteGeometry, endGeometry],
  );

  const buckets = (
    <>
      <TierInstances
        geometry={concreteGeometry}
        material={concrete}
        placements={placements.concrete}
        receiveShadow
        batching={batching}
      />
      <TierInstances
        geometry={chairFront}
        material={seatMat}
        placements={placements.longitudinalSeats}
        batching={batching}
      />
      <TierInstances
        geometry={endGeometry}
        material={seatMatSide}
        placements={placements.endSeats}
        batching={batching}
      />
    </>
  );
  return batching === "legacy" ? (
    <StaticBatch
      immutable
      signature={`tiers:${rings}:${concrete.uuid}:${seatMat.uuid}:${seatMatSide.uuid}`}
    >
      {buckets}
    </StaticBatch>
  ) : (
    <group ref={censusRef("static")}>{buckets}</group>
  );
}

/** Lit concrete that keeps its albedo but skips the reflection path. */
function useBackgroundConcrete(...options: Parameters<typeof useConcrete>) {
  const source = useConcrete(...options);
  const material = useMemo(() => {
    const background = stadiumBackgroundMaterial(source);
    background.vertexColors = true;
    background.name = "bowl-concrete";
    return background;
  }, [source]);
  useEffect(() => {
    // The compressed albedo may arrive later and replaces the source texture.
    const sync = () => {
      if (material.map === source.map) return;
      const appears = Boolean(material.map) !== Boolean(source.map);
      material.map = source.map;
      if (appears) material.needsUpdate = true;
    };
    const unsubscribe = onKtx2Ready(() => queueMicrotask(sync));
    sync();
    return unsubscribe;
  }, [material, source]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

type StandProps = {
  homeColor: string;
  awayColor: string;
  quality: Quality;
  goalPulse: React.MutableRefObject<number>;
  night: boolean;
  family: StadiumFamilySpec;
  rings: number;
  occupancy: number;
  supporters?: SupporterMatchday | undefined;
};

function ModelledStands({ accent, ...props }: StandProps & { accent: string }) {
  const { family, night } = props;
  const concrete = useBackgroundConcrete(
    night ? family.concreteNight : family.concreteDay,
    10,
    true,
    false,
    0.5,
  );
  return (
    <BowlStands
      rings={props.rings}
      concrete={concrete}
      homeColor={props.homeColor}
      awayColor={props.awayColor}
      accent={accent}
      steel={family.steelColor}
      occupancy={props.occupancy}
      pulse={props.goalPulse}
      supporters={props.supporters}
    />
  );
}

/** Stepped boxes, printed seat rows and crowd cards of the lighter profiles. */
function BoxedStands({
  homeColor,
  awayColor,
  quality,
  goalPulse,
  night,
  family,
  rings,
  occupancy,
  supporters,
  webgl2,
}: StandProps & { webgl2: boolean }) {
  const vis = useVisual();
  const budget = useRuntimeSceneBudget();
  const crowdBudget = useMemo(
    () => ({ ...budget, crowdInstances: Math.round(budget.crowdInstances * occupancy) }),
    [budget, occupancy],
  );
  const maximumDensity = quality === "alta" ? 460 : quality === "media" ? 240 : 100;
  // Keep enough source people to fill visible tiles, without allocating the
  // former 20k-person global crowd before the renderer can cull it.
  const sourceDensity = Math.max(
    32,
    Math.ceil((budget.crowdInstances * 1.8) / Math.max(1, rings * 3.2)),
  );
  const density = Math.round(
    Math.min(maximumDensity, sourceDensity) * Math.max(0.1, vis.crowdDensity),
  );
  const physicalWall =
    budget.tier === "cinema" ||
    (typeof location !== "undefined" &&
      location.pathname.endsWith("/graphics-benchmark.html") &&
      new URLSearchParams(location.search).get("backgroundLighting") === "legacy");
  const wallMat = useConcrete(
    night ? family.wallNight : family.wallDay,
    14,
    quality === "alta",
    physicalWall,
    0.26,
  );

  // Tucked strictly behind the stepped risers and below the top tier/roof line
  // so no untextured grey slab protrudes past the stadium bowl at corners.
  const outerWalls = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const wallHeight = Math.min(10, Math.max(4.5, 1.5 + rings * 1.15));
    const wallY = wallHeight * 0.5;
    for (const z of [-1, 1]) {
      const g = new THREE.BoxGeometry(FIELD_X * 2 + 26, wallHeight, 1.6);
      g.translate(0, wallY, z * (FIELD_Z + 8.6 + rings * 1.5));
      geos.push(g);
    }
    for (const x of [-1, 1]) {
      const g = new THREE.BoxGeometry(1.6, wallHeight, FIELD_Z * 2 + 30);
      g.translate(x * (FIELD_X + 11.6 + rings * 1.5), wallY, 0);
      geos.push(g);
    }
    const merged = mergeGeometries(geos, false)!;
    geos.forEach((g) => g.dispose());
    return merged;
  }, [rings]);
  useEffect(() => () => outerWalls.dispose(), [outerWalls]);

  const crowd = useMemo(() => {
    const positions: THREE.Vector3[] = [];
    const colors: THREE.Color[] = [];
    const skins: THREE.Color[] = [];
    const home = new THREE.Color(homeColor);
    const homeAlt = new THREE.Color(homeColor).offsetHSL(0, -0.1, 0.14);
    const away = new THREE.Color(awayColor);
    const whiteHighlight = new THREE.Color("#f2f2f2");
    const neutral = ["#d8d8d8", "#8fa3b8", "#42506b", "#e0c07a", "#b8c4cf", "#6c7a8c"].map(
      (c) => new THREE.Color(c),
    );
    const skinColors = ["#e8b98f", "#d19b6d", "#a9713f", "#7a4b26", "#f2cfa8", "#5c3418"].map(
      (c) => new THREE.Color(c),
    );
    const xAisles = stadiumAisleCenters(FIELD_X);
    const zAisles = [-24, 24] as const;

    /** Setores: a torcida se agrupa em blocos, como num estádio de verdade.
     *  Cada bloco tem uma cor dominante e uma minoria de camisas neutras. */
    const SECTORS = 14;
    const sectorColor = (sector: number, side: number) => {
      const s = (sector + (side > 0 ? 0 : 7)) % SECTORS;
      if (s < 3) return home; // arquibancada organizada mandante
      if (s === 3 || s === 10) return homeAlt; // bloco do terceiro uniforme
      if (s >= 11) return away; // setor visitante
      return neutral[s % neutral.length]!;
    };
    const shirtFor = (sector: number, side: number, v: ReturnType<typeof crowdSeatVariation>) => {
      const dominant = sectorColor(sector, side);
      // A deterministic minority breaks the block colour without re-hashing the seat.
      const base = v.shirt < 0.28 ? neutral[Math.floor(v.offset * neutral.length)]! : dominant;
      return base.clone().multiplyScalar(0.78 + v.shade * 0.34);
    };

    for (let ring = 0; ring < rings; ring++) {
      for (let i = 0; i < density; i++) {
        const t = i / density;
        const px = -FIELD_X - 10 + t * (FIELD_X * 2 + 20);
        if (xAisles.some((aisle) => Math.abs(px - aisle) < STADIUM_AISLE_WIDTH / 2 + 0.45))
          continue;
        const sector = Math.floor(t * SECTORS);
        for (const zSide of [-1, 1]) {
          const variation = crowdSeatVariation(i, ring, zSide, 0);
          positions.push(
            stadiumCrowdSeatPosition(
              px,
              2.8 + ring * 1.45,
              zSide * (FIELD_Z + 7 + ring * 1.5),
              variation,
              "x",
            ),
          );
          colors.push(shirtFor(sector, zSide, variation));
          skins.push(skinColors[variation.skin]!);
        }
      }
    }
    for (let ring = 0; ring < rings; ring++) {
      const n = Math.round(density * 0.6);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const pz = -FIELD_Z - 8 + t * (FIELD_Z * 2 + 16);
        if (zAisles.some((aisle) => Math.abs(pz - aisle) < 0.88)) continue;
        const sector = Math.floor(t * SECTORS);
        for (const xSide of [-1, 1]) {
          const variation = crowdSeatVariation(i, ring, xSide, 1);
          positions.push(
            stadiumCrowdSeatPosition(
              xSide * (FIELD_X + 10 + ring * 1.5),
              2.8 + ring * 1.45,
              pz,
              variation,
              "z",
            ),
          );
          // Alternate colours behind the home goal, but preserve the exact
          // palette and seed as before; vary only each spectator's position.
          const mosaic =
            xSide === 1
              ? variation.shirt < 0.27
                ? whiteHighlight
                : home
              : shirtFor(sector, xSide, variation);
          colors.push(mosaic);
          skins.push(skinColors[variation.skin]!);
        }
      }
    }
    return { positions, colors, skins };
  }, [homeColor, awayColor, density, rings]);

  return (
    <>
      {/* muro externo (atrás das arquibancadas) */}
      <mesh geometry={outerWalls} material={wallMat} />
      <Tiers
        rings={rings}
        homeColor={homeColor}
        awayColor={awayColor}
        high={quality === "alta"}
        night={night}
        family={family}
      />
      <CrowdBackdrop
        stepped={quality === "alta"}
        homeColor={homeColor}
        awayColor={awayColor}
        rings={rings}
        occupancy={occupancy}
        night={night}
      />
      <CrowdLod
        crowd={crowd}
        pulse={goalPulse}
        budget={crowdBudget}
        supporters={supporters}
        webgl2={webgl2}
      />
    </>
  );
}

export function Stands({
  homeColor,
  awayColor,
  quality,
  goalPulse,
  night,
  time,
  supporters,
  venue,
  ringLimit,
  sim,
  webgl2,
}: {
  sim: SimView;
  homeColor: string;
  awayColor: string;
  quality: Quality;
  goalPulse: React.MutableRefObject<number>;
  night: boolean;
  time?: TimeOfDay | undefined;
  venue: ReturnType<typeof import("@/game/venue-profile").venueProfile>;
  ringLimit: number;
  supporters?: SupporterMatchday | undefined;
  webgl2: boolean;
}) {
  const budget = useRuntimeSceneBudget();
  const rings = ringLimit;
  // GLSL hooks fold and animate the seated model, so WebGPU keeps the boxes.
  const modelled = webgl2 && budget.geometry.modelledSeats;
  const accent = venue.accent || homeColor;
  const shared: StandProps = {
    homeColor,
    awayColor,
    quality,
    goalPulse,
    night,
    family: stadiumMaterials(venue.family),
    rings,
    occupancy: supporters?.occupancy ?? 1,
    supporters,
  };

  return (
    <group>
      {modelled ? (
        <ModelledStands {...shared} accent={accent} />
      ) : (
        <BoxedStands {...shared} webgl2={webgl2} />
      )}
      {venue.roof === "total" && (
        <StadiumRoof rings={rings} time={time ?? (night ? "noite" : "dia")} />
      )}
      {quality !== "baixa" ? (
        <ArenaArchitecture
          family={venue.family}
          roof={venue.roof}
          rings={rings}
          color={accent}
          night={night}
          stands={modelled ? "modelled" : "boxed"}
        />
      ) : null}
      <Banners color={homeColor} alt={awayColor} rings={rings} modelled={modelled} />
      <CrowdFlags
        sim={sim}
        color={homeColor}
        alt={awayColor}
        rings={rings}
        count={budget.flagCount}
        webgl2={webgl2}
        modelled={modelled}
      />
    </group>
  );
}
