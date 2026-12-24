import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";
import { useVisual } from "@/game/visual-settings";
import { bowlAttendance, type BowlBlock } from "@/game/bowl-attendance";
import { bowlCrowdMaterial, createBowlCrowdUniforms } from "@/game/bowl-crowd-material";
import { BowlNearSeats, NEAR_SEATS_TURN } from "@/game/bowl-near-seats";
import { bowlSupporterGeometry } from "@/game/bowl-supporter-geometry";
import type { SupporterMatchday } from "@/game/career-world-types";
import { censusRef } from "@/game/scene-census";
import { bowlTerraceGeometry } from "@/game/stadium-bowl-geometry";
import { bowlLayout, bowlSeats } from "@/game/stadium-bowl-layout";
import { aimStandLight, standSurface } from "@/game/stadium-stand-light";
import type { TimeOfDay, Weather } from "@/game/matchday";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { CrowdReactionState } from "./crowd-reaction-context";

/** Metres the lens may travel before the close seats are chosen again. */
const REPACK_DISTANCE = 1.5;
/** Close seats the buffer holds; `crowdCloseReach` decides how far they go. */
const CLOSE_CAPACITY = 500;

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
  const blocks = useMemo(
    () => bowlAttendance(bowlSeats(layout), homeColor, awayColor, share),
    [layout, homeColor, awayColor, share],
  );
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
      seats,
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
    const { picker, seats, mesh } = close;
    const view = new THREE.Frustum();
    const projection = new THREE.Matrix4();
    const look = new THREE.Vector3();
    const group = new THREE.LOD();
    group.add(...farMeshes, mesh);
    group.update = (camera) => {
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      view.setFromProjectionMatrix(projection, camera.coordinateSystem);
      blocks.forEach(({ boxes, count }, i) => {
        farMeshes[i]!.count = boxes.some((box) => view.intersectsBox(box)) ? count : 0;
      });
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
      for (let i = 0; i < picker.count; i++) {
        const block = blocks[picker.seats[i * 2]!]!;
        const slot = picker.seats[i * 2 + 1]!;
        seats.matrices.set(block.matrices.subarray(slot * 16, slot * 16 + 16), i * 16);
        for (const [, source, size] of SEAT_ATTRIBUTES)
          seats[source].set(block[source].subarray(slot * size, slot * size + size), i * size);
      }
      mesh.count = picker.count;
      if (picker.count > 0) {
        const refresh = (attribute: THREE.BufferAttribute, size: number) => {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, picker.count * size);
          attribute.needsUpdate = true;
        };
        refresh(mesh.instanceMatrix, 16);
        for (const [name, , size] of SEAT_ATTRIBUTES)
          refresh(mesh.geometry.getAttribute(name) as THREE.InstancedBufferAttribute, size);
      }
      // The boundary stays where the list was made; it follows on the next refill.
      uniforms.crowdEye.value.set(eye.x, eye.y, eye.z, picker.radius);
    };
    return group;
  }, [blocks, close, farMeshes, shared]);
  useFrame(({ clock, scene }) => {
    const { uniforms } = shared;
    const time = clock.elapsedTime;
    uniforms.crowdTime.value = time;
    const state = scene.userData["crowdReactionState"] as
      { reaction: React.MutableRefObject<CrowdReactionState> } | undefined;
    const mood = state?.reaction.current;
    const intensity = mood?.intensity ?? 0;
    const surge =
      mood?.mood === "erupt" ? 1 : mood?.mood === "chance" ? 0.8 : mood?.mood === "buzz" ? 0.18 : 0;
    uniforms.crowdReactionOrigin.value = mood?.side === "away" ? Math.PI : 0;
    uniforms.crowdPulse.value = Math.max(pulse.current, intensity * surge);
    const climate = supporters?.climate;
    uniforms.crowdAgitation.value = Math.max(
      climate === "protesto"
        ? supporters!.intensity
        : climate === "cobrança"
          ? supporters!.intensity * 0.4
          : 0,
      intensity * (mood?.mood === "protest" ? 1 : mood?.mood === "chance" ? 0.55 : 0.22),
    );
    uniforms.crowdWave.value = (time * 0.22) % (Math.PI * 2);
  });

  return (
    <group>
      <group ref={censusRef("static")} dispose={null}>
        <mesh geometry={terrace.concrete} material={surface} receiveShadow />
        <mesh geometry={terrace.paint} material={shared.paint} />
      </group>
      <group ref={censusRef("crowd")} dispose={null}>
        <primitive object={stands} />
      </group>
    </group>
  );
}
