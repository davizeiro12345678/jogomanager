import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";
import { useVisual } from "@/game/visual-settings";
import { bowlAttendance, type BowlBlock } from "@/game/bowl-attendance";
import {
  bowlCrowdMaterial,
  createBowlCrowdUniforms,
  printCrowdKit,
} from "@/game/bowl-crowd-material";
import { BowlNearSeats, NEAR_SEATS_TURN, blockInView } from "@/game/bowl-near-seats";
import { bowlSupporterGeometry } from "@/game/bowl-supporter-geometry";
import type { SupporterMatchday } from "@/game/career-world-types";
import { censusRef } from "@/game/scene-census";
import { kitFor } from "@/game/kits";
import type { TeamSetup } from "@/game/sim-contracts";
import { bowlRibbonGeometry, bowlTerraceGeometry } from "@/game/stadium-bowl-geometry";
import { bowlLayout, bowlSeats } from "@/game/stadium-bowl-layout";
import { aimStandLight, standSurface } from "@/game/stadium-stand-light";
import type { TimeOfDay, Weather } from "@/game/matchday";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { crowdSceneState, feedCrowd } from "./crowd-reaction-context";
import { bannerInk, cardLetters, ribbonTexture } from "./textures/tifo";

/** Metres the lens may travel before the close seats are chosen again. */
const REPACK_DISTANCE = 1.5;
/** Close seats the buffer holds; `crowdCloseReach` decides how far they go. */
const CLOSE_CAPACITY = 500;

/** Attribute, array of the block and numbers per seat. */
const SEAT_ATTRIBUTES = [
  ["crowdShirt", "shirts", 3],
  ["crowdSkin", "skins", 3],
  ["crowdStyle", "styles", 2],
  ["crowdChair", "chairs", 3],
] as const;

type SeatArrays = Pick<BowlBlock, "matrices" | "shirts" | "skins" | "styles" | "chairs">;

/** Shares vertices with the model and owns only the per-seat buffers. */
function seatedGeometry(model: THREE.BufferGeometry, seats: SeatArrays) {
  const geometry = new THREE.BufferGeometry();
  geometry.name = model.name;
  geometry.setIndex(model.index);
  for (const [name, attribute] of Object.entries(model.attributes))
    geometry.setAttribute(name, attribute);
  for (const [name, source, size] of SEAT_ATTRIBUTES)
    geometry.setAttribute(name, new THREE.InstancedBufferAttribute(seats[source], size));
  return geometry;
}

/** Copies the chosen seats and marks the part of the buffer they fill. */
function fillSeats(
  attribute: THREE.BufferAttribute,
  range: { start: number; count: number },
  blocks: readonly BowlBlock[],
  key: keyof SeatArrays,
  size: number,
  { count, seats }: BowlNearSeats,
) {
  const target = attribute.array;
  for (let i = 0; i < count; i++) {
    const source = blocks[seats[i * 2]!]![key];
    const from = seats[i * 2 + 1]! * size;
    for (let k = 0; k < size; k++) target[i * size + k] = source[from + k]!;
  }
  range.start = 0;
  range.count = count * size;
  attribute.updateRanges.length = 0;
  attribute.updateRanges.push(range);
  attribute.needsUpdate = true;
}

function emptySeats(count: number): SeatArrays {
  return {
    matrices: new Float32Array(count * 16),
    shirts: new Float32Array(count * 3),
    skins: new Float32Array(count * 3),
    styles: new Float32Array(count * 2),
    chairs: new Float32Array(count * 3),
  };
}

/**
 * The modelled ground of desktop Alta and Cinema: rounded two-tier terraces,
 * real chairs and one low-poly person per occupied chair. Every buffer is
 * uploaded once; a frame costs a few uniforms, and only a lens that travels,
 * turns or zooms refills the small close-up buffer.
 */
export function BowlStands({
  rings,
  concrete,
  homeColor,
  awayColor,
  accent,
  home,
  away,
  steel,
  occupancy,
  pulse,
  supporters,
  covered,
  time,
  weather,
  wet,
}: {
  rings: number;
  concrete: THREE.MeshLambertMaterial;
  homeColor: string;
  awayColor: string;
  accent: string;
  home: TeamSetup;
  away: TeamSetup;
  steel: string;
  occupancy: number;
  pulse: React.MutableRefObject<number>;
  supporters?: SupporterMatchday | undefined;
  /** A roof runs around the whole ground. */
  covered: boolean;
  time: TimeOfDay;
  weather?: Weather | undefined;
  wet?: number | undefined;
}) {
  const budget = useRuntimeSceneBudget();
  const layout = useMemo(() => bowlLayout(rings), [rings]);
  const terrace = useMemo(
    () => bowlTerraceGeometry(layout, { accent, steel }),
    [layout, accent, steel],
  );
  useEffect(
    () => () => {
      terrace.concrete.dispose();
      terrace.paint.dispose();
    },
    [terrace],
  );
  // The match decides how full the ground is; the player's setting scales it.
  const share = Math.min(0.97, occupancy * useVisual().crowdDensity);
  const blocks = useMemo(() => {
    const rows = Math.min(11, layout.lowerRows);
    // The block between two aisles behind the goal is 14.9 of these 37 metres.
    const read = cardLetters(home.short, 54);
    return bowlAttendance(
      bowlSeats(layout),
      homeColor,
      awayColor,
      share,
      read && {
        ink: bannerInk(homeColor, home.secondary),
        rows,
        // The lowest rows stop at the television platform behind the goal, and
        // the balcony hides the last one: it used to swallow the bar of an F.
        at: (along, row) => read(0.5 + along / 37, (row - 1.5) / (rows - 2)),
      },
    );
  }, [layout, homeColor, awayColor, share, home.short, home.secondary]);
  const shared = useMemo(() => {
    const uniforms = createBowlCrowdUniforms();
    const far = bowlSupporterGeometry("far");
    const near = bowlSupporterGeometry("near");
    return {
      uniforms,
      far,
      near,
      farMaterial: bowlCrowdMaterial(uniforms, false),
      nearMaterial: bowlCrowdMaterial(uniforms, true),
      paint: standSurface(
        new THREE.MeshLambertMaterial({ vertexColors: true, name: "bowl-paint" }),
        uniforms,
      ),
    };
  }, []);
  // The surface takes its program from the hook: set before its first frame.
  const surface = useMemo(() => standSurface(concrete, shared.uniforms, true), [concrete, shared]);
  useMemo(() => {
    const { crowdKitHome, crowdKitAway } = shared.uniforms;
    for (const [target, { clubId, primary, secondary }] of [
      [crowdKitHome.value, home],
      [crowdKitAway.value, away],
    ] as const)
      printCrowdKit(target, kitFor(clubId, primary, secondary), primary);
  }, [shared, home, away]);
  const ribbon = useMemo(() => {
    const geometry = bowlRibbonGeometry(layout);
    const map = geometry && ribbonTexture(home.name, home.primary, home.secondary);
    return map ? { geometry, map, material: new THREE.MeshBasicMaterial({ map }) } : null;
  }, [layout, home.name, home.primary, home.secondary]);
  useEffect(
    () => () => {
      ribbon?.geometry?.dispose();
      ribbon?.map.dispose();
      ribbon?.material.dispose();
    },
    [ribbon],
  );
  useMemo(
    () => aimStandLight(shared.uniforms, rings, covered, time, weather, wet),
    [shared, rings, covered, time, weather, wet],
  );
  useEffect(
    () => () => {
      shared.far.dispose();
      shared.near.dispose();
      shared.farMaterial.dispose();
      shared.nearMaterial.dispose();
      shared.paint.dispose();
    },
    [shared],
  );
  const farMeshes = useMemo(
    () =>
      blocks.map((block) => {
        const geometry = seatedGeometry(shared.far, block);
        const mesh = new THREE.InstancedMesh(geometry, shared.farMaterial, 0);
        mesh.instanceMatrix = new THREE.InstancedBufferAttribute(block.matrices, 16);
        // Known bounds: Three would otherwise walk every matrix to sort them.
        mesh.boundingSphere = block.sphere;
        // `stands.update` tests its boxes: the sphere of a long stand is so wide
        // that the rows behind the lens were always drawn.
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        return mesh;
      }),
    [blocks, shared],
  );
  useEffect(
    () => () =>
      farMeshes.forEach((mesh) => {
        mesh.geometry.dispose();
        mesh.dispose();
      }),
    [farMeshes],
  );
  const close = useMemo(() => {
    const seats = emptySeats(CLOSE_CAPACITY);
    const mesh = new THREE.InstancedMesh(
      seatedGeometry(shared.near, seats),
      shared.nearMaterial,
      0,
    );
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(seats.matrices, 16);
    mesh.count = 0;
    // Its seats are already chosen inside the picture.
    mesh.boundingSphere = new THREE.Sphere();
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    return {
      mesh,
      ranges: [0, 1, 2, 3, 4].map(() => ({ start: 0, count: 0 })),
      picker: new BowlNearSeats(CLOSE_CAPACITY),
      eye: new THREE.Vector3(Infinity),
      look: new THREE.Vector3(),
      zoom: 0,
    };
  }, [shared]);
  useEffect(
    () => () => {
      close.mesh.geometry.dispose();
      close.mesh.dispose();
    },
    [close],
  );
  const { crowdCloseReach, crowdLimbs } = budget.geometry;
  useEffect(() => {
    // New colours or another reach: a still lens would keep the old seats.
    close.eye.setX(Infinity);
  }, [blocks, close, crowdCloseReach]);
  useEffect(() => {
    // Under pressure the far model keeps chair, trunk and head: legs and arms
    // stand at the end of the index and are mostly hidden by the next row.
    const kept = crowdLimbs ? Infinity : (shared.far.userData["essentialIndices"] as number);
    farMeshes.forEach((mesh) => mesh.geometry.setDrawRange(0, kept));
  }, [crowdLimbs, farMeshes, shared]);

  const reach = useRef(crowdCloseReach);
  reach.current = crowdCloseReach;
  // Three asks a LOD to update with the lens of the picture being drawn, before
  // it visits the children. A camera cut therefore never shows a missing stand.
  // Only `count` changes: the glow passes hide meshes through `visible`.
  const stands = useMemo(() => {
    const { uniforms } = shared;
    const { picker, ranges, mesh } = close;
    const view = new THREE.Frustum();
    const projection = new THREE.Matrix4();
    const look = new THREE.Vector3();
    const group = new THREE.LOD();
    group.update = (camera) => {
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      view.setFromProjectionMatrix(projection, camera.coordinateSystem);
      for (let i = 0; i < blocks.length; i++)
        farMeshes[i]!.count = blockInView(blocks[i]!, view) ? blocks[i]!.count : 0;
      const eye = camera.position;
      const zoom = camera.projectionMatrix.elements[5]!;
      look.setFromMatrixColumn(camera.matrixWorld, 2);
      if (
        close.eye.distanceTo(eye) <= REPACK_DISTANCE &&
        close.look.angleTo(look) <= NEAR_SEATS_TURN &&
        Math.abs(close.zoom - zoom) <= zoom * 0.04 &&
        (reach.current > 0 || picker.count === 0)
      )
        return;
      close.eye.copy(eye);
      close.look.copy(look);
      close.zoom = zoom;
      picker.select(blocks, eye.x, eye.y, eye.z, reach.current, view);
      mesh.count = picker.count;
      if (picker.count > 0) {
        fillSeats(mesh.instanceMatrix, ranges[4]!, blocks, "matrices", 16, picker);
        for (let i = 0; i < SEAT_ATTRIBUTES.length; i++) {
          const [name, key, size] = SEAT_ATTRIBUTES[i]!;
          const attribute = mesh.geometry.getAttribute(name) as THREE.InstancedBufferAttribute;
          fillSeats(attribute, ranges[i]!, blocks, key, size, picker);
        }
      }
      // The boundary stays where the list was made; it follows on the next refill.
      uniforms.crowdEye.value.set(eye.x, eye.y, eye.z, picker.radius);
    };
    return group;
  }, [blocks, close, farMeshes, shared]);
  // In an effect, not in the memo: strict mode runs a memo twice, and the second
  // group would take the meshes away from the one on screen.
  useLayoutEffect(() => {
    stands.add(...farMeshes, close.mesh);
    return () => void stands.clear();
  }, [stands, farMeshes, close]);
  useFrame(({ clock, scene }, dt) => {
    feedCrowd(shared.uniforms, scene, clock.elapsedTime, dt, pulse.current, supporters);
    if (!ribbon) return;
    // Screens turn down at night and up for a goal; the text strolls by.
    const still = crowdSceneState(scene)?.still;
    const glow = still ? 1 : 1 + pulse.current * 0.5;
    ribbon.material.color.setScalar((time === "noite" ? 0.7 : 1.2) * glow);
    ribbon.map.offset.x = still ? 0 : (clock.elapsedTime * 0.02) % 1;
  });

  return (
    <group>
      <group ref={censusRef("static")} dispose={null}>
        <mesh geometry={terrace.concrete} material={surface} receiveShadow />
        <mesh geometry={terrace.paint} material={shared.paint} />
        {ribbon?.geometry ? <mesh geometry={ribbon.geometry} material={ribbon.material} /> : null}
      </group>
      <group ref={censusRef("crowd")} dispose={null}>
        <primitive object={stands} />
      </group>
    </group>
  );
}
