import { crowdSeatVariation } from "@/game/stadium-visual-calibration";
import { stadiumCrowdSeatPosition } from "@/game/crowd-seat-position";
/** Stadium architecture, grandstands, crowds and signage.
 * Geometry and resource lifecycles are isolated from match broadcast logic.
 */
import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";
import type { SupporterMatchday } from "@/game/career-world-types";
import { censusRef } from "@/game/scene-census";
import { stadiumMaterials, type StadiumFamilySpec } from "@/game/stadium-family";
import type { SimView, TeamSetup } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { TimeOfDay, Weather } from "@/game/matchday";
import { stadiumBackgroundMaterial } from "@/game/stadium-background-material";
import {
  STADIUM_AISLE_WIDTH,
  stadiumAisleCenters,
  stadiumSeatFront,
} from "@/game/stadium-structure";
import {
  aimStandLight,
  createStandLight,
  standSurface,
  type StandLight,
} from "@/game/stadium-stand-light";
import { crowdWardrobe } from "@/game/bowl-attendance";
import { isCoarsePointer } from "@/game/device";
import { stadiumTierInstances, type StadiumTierInstance } from "@/game/stadium-tier-instances";
import { ktx2, needsKtx2ProceduralFallback, onKtx2Ready } from "@/game/textures/ktx2";
import { useVisual } from "@/game/visual-settings";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Quality } from "../Stadium3D";
import { ArenaArchitecture } from "./ArenaArchitecture";
import { BowlStands } from "./BowlStands";
import { CrowdLod } from "./CrowdLod";
import {
  concreteAlbedo,
  concreteRoughness,
  retainSeatsTexture,
  seatsTexture,
} from "./textures/concrete";
import { STADIUM_SEATS_PER_TILE } from "@/game/stadium-seat-palette";
import { Banners, CrowdBackdrop, CrowdFlags } from "./StadiumCrowdDecor";
import { FarStandRoof, StadiumRoof } from "./StadiumRoof";
import { Skyline } from "./StadiumSkyline";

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
  color: string,
  repeat: number,
  high: boolean,
  physical: boolean,
  albedoLift: number,
) {
  const { material, dress, dispose } = useMemo(() => {
    const material = new THREE.MeshStandardMaterial({
      // Albedo already contains concrete pigmentation. Multiplying it by a
      // second dark grey crushed all panel detail, especially on the stairs.
      color: new THREE.Color(color).lerp(new THREE.Color("#ffffff"), albedoLift),
      roughness: 0.96,
      metalness: 0.02,
    });
    material.normalScale.set(0.24, 0.24);
    const owned = new Set<THREE.Texture>();
    /** Compressed maps arrive one by one and replace what stood in for them. */
    const dress = () => {
      const { map, rough, normal } = resolveConcreteMaps(high, physical);
      assignClonedTexture(material, "map", map, repeat, owned);
      assignClonedTexture(material, "roughnessMap", rough, repeat, owned);
      assignClonedTexture(material, "normalMap", normal, repeat, owned);
    };
    dress();
    const dispose = () => {
      for (const texture of owned) texture.dispose();
      owned.clear();
      material.dispose();
    };
    return { material, dress, dispose };
  }, [color, repeat, high, physical, albedoLift]);
  useEffect(() => {
    dress();
    return onKtx2Ready(dress);
  }, [dress]);
  useEffect(() => dispose, [dispose]);
  return material;
}

/** Three meshes replace the former tiers' hidden source hierarchy. Instances
 * are immutable after layout; bounds are computed once for camera culling. */
function TierInstances({
  geometry,
  material,
  placements,
  receiveShadow = false,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  placements: StadiumTierInstance[];
  receiveShadow?: boolean;
}) {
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
  trim,
  high,
  night,
  family,
  light,
  taken,
}: {
  light?: StandLight | undefined;
  /** How much of the printed seats the people of this quality hide. */
  taken: number;
  rings: number;
  homeColor: string;
  /** Second colour of the club that owns the chairs. */
  trim: string;
  high: boolean;
  night: boolean;
  family: StadiumFamilySpec;
}) {
  const sceneTier = useRuntimeSceneBudget().tier;
  const physical = sceneTier === "cinema";
  const lenX = FIELD_X * 2 + 30;
  const lenZ = FIELD_Z * 2 + 34;
  const source = useConcrete(
    night ? family.concreteNight : family.concreteDay,
    10,
    high,
    physical,
    // Treads sit under several thousand feet. At wall brightness their edges
    // ruled a pale line across every row and flattened the crowd.
    0.42,
  );
  const background = useBackgroundConcrete(source, false, light);
  const concrete = physical ? source : background;
  const chairFront = useMemo(
    () => stadiumSeatFront(lenX, 1.2, stadiumAisleCenters(FIELD_X)),
    [lenX],
  );
  useEffect(() => () => chairFront.dispose(), [chairFront]);

  const seatTexture = useMemo(() => seatsTexture(homeColor, trim), [homeColor, trim]);
  useEffect(() => retainSeatsTexture(seatTexture), [seatTexture]);
  const seatMat = useMemo(() => {
    const t = seatTexture;
    const m = physical
      ? new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.82 })
      : new THREE.MeshLambertMaterial({ color: "#ffffff" });
    if (light && m instanceof THREE.MeshLambertMaterial) standSurface(m, light);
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
  }, [homeColor, lenX, light, physical, seatTexture]);
  const seatMatSide = useMemo(() => {
    const c = seatMat.clone();
    // `clone` copies no shader hook.
    if (light && c instanceof THREE.MeshLambertMaterial) standSurface(c, light);
    if (c.map) {
      const t = c.map.clone();
      t.needsUpdate = true;
      t.repeat.set(lenZ / (STADIUM_SEATS_PER_TILE * 0.55), 1);
      c.map = t;
    }
    return c;
  }, [seatMat, lenZ, light]);
  useEffect(() => {
    if (!seatTexture) return;
    // People hide the seats of a full stand; bare, they ruled it with red bands.
    const seatTint = new THREE.Color(night && (physical || !light) ? "#9aa9bc" : "#e6eaee");
    seatTint.multiplyScalar(1 - taken);
    (seatMat as THREE.MeshStandardMaterial).color.copy(seatTint);
    (seatMatSide as THREE.MeshStandardMaterial).color.copy(seatTint);
  }, [seatMat, seatMatSide, seatTexture, night, light, physical, taken]);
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

  return (
    <group ref={censusRef("static")}>
      <TierInstances
        geometry={concreteGeometry}
        material={concrete}
        placements={placements.concrete}
        receiveShadow
      />
      <TierInstances
        geometry={chairFront}
        material={seatMat}
        placements={placements.longitudinalSeats}
      />
      <TierInstances
        geometry={endGeometry}
        material={seatMatSide}
        placements={placements.endSeats}
      />
    </group>
  );
}

/** Lit concrete that keeps its albedo but skips the reflection path. */
function useBackgroundConcrete(
  source: THREE.MeshStandardMaterial,
  vertexColors: boolean,
  light?: StandLight,
) {
  const material = useMemo(() => {
    const background = stadiumBackgroundMaterial(source);
    background.vertexColors = vertexColors;
    return light ? standSurface(background, light) : background;
  }, [source, vertexColors, light]);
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
  covered: boolean;
  time: TimeOfDay;
  weather?: Weather | undefined;
  wet?: number | undefined;
};

function ModelledStands({
  accent,
  home,
  away,
  ...props
}: StandProps & { accent: string; home: TeamSetup; away: TeamSetup }) {
  const { family, night } = props;
  const source = useConcrete(
    night ? family.concreteNight : family.concreteDay,
    10,
    true,
    false,
    0.5,
  );
  const concrete = useBackgroundConcrete(source, true);
  return (
    <BowlStands
      rings={props.rings}
      concrete={concrete}
      homeColor={props.homeColor}
      awayColor={props.awayColor}
      accent={accent}
      home={home}
      away={away}
      steel={family.steelColor}
      occupancy={props.occupancy}
      pulse={props.goalPulse}
      supporters={props.supporters}
      covered={props.covered}
      time={props.time}
      weather={props.weather}
      wet={props.wet}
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
  covered,
  time,
  weather,
  wet,
  trim,
}: StandProps & { webgl2: boolean; trim: string }) {
  const vis = useVisual();
  const budget = useRuntimeSceneBudget();
  const light = useMemo(() => (webgl2 ? createStandLight() : undefined), [webgl2]);
  useMemo(
    () =>
      light && aimStandLight(light, rings, covered, time, weather, wet, false, quality === "baixa"),
    [light, rings, covered, time, weather, wet, quality],
  );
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
  const crowd = useMemo(() => {
    const positions: THREE.Vector3[] = [];
    const colors: THREE.Color[] = [];
    const skins: THREE.Color[] = [];
    const { shirtOf } = crowdWardrobe(homeColor, awayColor);
    const skinColors = ["#e8b98f", "#d19b6d", "#a9713f", "#7a4b26", "#f2cfa8", "#5c3418"].map(
      (c) => new THREE.Color(c),
    );
    const xAisles = stadiumAisleCenters(FIELD_X);
    const zAisles = [-24, 24] as const;

    for (let ring = 0; ring < rings; ring++) {
      for (let i = 0; i < density; i++) {
        const t = i / density;
        const px = -FIELD_X - 10 + t * (FIELD_X * 2 + 20);
        if (xAisles.some((aisle) => Math.abs(px - aisle) < STADIUM_AISLE_WIDTH / 2 + 0.45))
          continue;
        for (const zSide of [-1, 1]) {
          // The television platforms: nobody sits between the tripod's legs.
          if (!ring && zSide > 0 && Math.abs(Math.abs(px) - 28) < 1.3) continue;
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
          colors.push(shirtOf(i, ring, zSide + 1, t));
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
        if (!ring && Math.abs(pz) < 1.3) continue;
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
          colors.push(shirtOf(i, ring, 2 - xSide, t));
          skins.push(skinColors[variation.skin]!);
        }
      }
    }
    return { positions, colors, skins };
  }, [homeColor, awayColor, density, rings]);

  return (
    <>
      <Tiers
        rings={rings}
        homeColor={homeColor}
        trim={trim}
        high={quality === "alta"}
        night={night}
        family={family}
        light={light}
        // The low tier draws so few people that many of these seats are in sight.
        // Without the stand light nothing gives back what this takes.
        taken={
          light ? occupancy * Math.min(1, vis.crowdDensity) * (quality === "baixa" ? 0.2 : 0.4) : 0
        }
      />
      <CrowdBackdrop
        // Four times the pixels of one still picture: read, not drawn again. From
        // the grass the coarse one showed people as rows of printed blocks.
        fine={quality === "alta" || (quality === "media" && !isCoarsePointer())}
        homeColor={homeColor}
        awayColor={awayColor}
        rings={rings}
        occupancy={occupancy}
        night={night}
        light={light}
      />
      <CrowdLod
        crowd={crowd}
        pulse={goalPulse}
        budget={crowdBudget}
        supporters={supporters}
        webgl2={webgl2}
        light={light}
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
  weather,
  wet,
}: {
  sim: SimView;
  homeColor: string;
  awayColor: string;
  quality: Quality;
  goalPulse: React.MutableRefObject<number>;
  night: boolean;
  time?: TimeOfDay | undefined;
  weather?: Weather | undefined;
  wet?: number | undefined;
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
    covered: venue.roof === "total",
    time: time ?? (night ? "noite" : "dia"),
    weather,
    wet,
  };

  return (
    <group>
      {modelled ? (
        <ModelledStands {...shared} accent={accent} home={sim.home} away={sim.away} />
      ) : (
        <BoxedStands {...shared} webgl2={webgl2} trim={sim.home.secondary} />
      )}
      <Skyline time={shared.time} club={sim.home.clubId} />
      {venue.roof === "total" && (
        <StadiumRoof rings={rings} time={shared.time} modelled={modelled} />
      )}
      {quality === "baixa" && venue.roof === "parcial" && <FarStandRoof rings={rings} />}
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
      <Banners
        name={sim.home.name}
        short={sim.home.short}
        color={homeColor}
        alt={sim.home.secondary}
        rings={rings}
        modelled={modelled}
      />
      <CrowdFlags
        sim={sim}
        color={homeColor}
        alt={awayColor}
        rings={rings}
        count={budget.flagCount}
        webgl2={webgl2}
        modelled={modelled}
        covered={shared.covered}
        time={shared.time}
        weather={weather}
        wet={wet}
      />
    </group>
  );
}
