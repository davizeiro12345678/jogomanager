import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { selectSwardCells, type SwardSelection } from "@/game/grass-cells";
import { selectGrassChunkContacts } from "@/game/grass-chunk-contacts";
import {
  createSwardCell,
  FAR_SWARD,
  NEAR_SWARD,
  swardBladeIndices,
  type SwardCell,
} from "@/game/grass-tuft";
import { createSwardMaterial } from "@/game/grass-tuft-material";
import { updateGrassWindResponse } from "@/game/grass-wind-response";
import { pitchSurfaceUniforms } from "@/game/pitch-material";
import { censusRef } from "@/game/scene-census";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { presentationBall } from "./stadium-ball";

const HALF_X = FIELD_X + 5;
const HALF_Z = FIELD_Z + 5;
/** Leaves shrink from the first height and are gone at the second. */
const LOW_LENS = 12;
const HIGH_LENS = 18;
/** Cells kept in view: they, not the distance, bound the triangles of a frame. */
const LAYERS = [
  { cell: NEAR_SWARD, capacity: 34, range: 26 },
  { cell: FAR_SWARD, capacity: 46, range: 40 },
] as const;

function createLayer(cell: SwardCell, capacity: number, material: THREE.Material) {
  const geometry = createSwardCell(cell);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // The selector already culled every cell.
  mesh.frustumCulled = false;
  // Before the pitch: the ground under a leaf then fails the depth test.
  mesh.renderOrder = -1;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  mesh.count = 0;
  mesh.raycast = () => undefined;
  return mesh;
}

/**
 * The ultra sward: two instanced draws of planted cells around the lens,
 * instead of one draw per 19 m chunk. `amount` is the share of leaves kept.
 */
export function GrassTufts({
  sim,
  surface,
  snow,
  amount,
}: {
  sim: SimView;
  surface: THREE.Material;
  snow: boolean;
  amount: number;
}) {
  const { material, uniforms } = useMemo(
    () => createSwardMaterial(pitchSurfaceUniforms(surface), snow),
    [surface, snow],
  );
  useEffect(() => () => material.dispose(), [material]);
  const [meshes] = useState(() =>
    LAYERS.map(({ cell, capacity }) => createLayer(cell, capacity, material)),
  );
  useEffect(() => {
    for (const mesh of meshes) mesh.material = material;
  }, [meshes, material]);
  useEffect(
    () => () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
    },
    [meshes],
  );
  // Leaves are stored in random order: a shorter draw range is a thinner sward,
  // so quality pressure never rebuilds or uploads geometry.
  useEffect(() => {
    LAYERS.forEach(({ cell }, index) => {
      const leaves = Math.round(cell.blades * Math.min(1, Math.max(0, amount)));
      meshes[index]!.geometry.setDrawRange(0, leaves * swardBladeIndices(cell));
    });
  }, [meshes, amount]);
  const view = useMemo(
    () => ({
      last: new Float32Array(18),
      product: new THREE.Matrix4(),
      frustum: new THREE.Frustum(),
      planes: new Float32Array(24),
      picked: { count: 0, reach: 0 } as SwardSelection,
    }),
    [],
  );
  useFrame(({ camera, clock, size }, dt) => {
    const rise = 1 - THREE.MathUtils.smoothstep(camera.position.y, LOW_LENS, HIGH_LENS);
    if (amount <= 0 || rise <= 0) {
      for (const mesh of meshes) mesh.visible = false;
      view.last.fill(NaN);
      return;
    }
    const ball = presentationBall(sim);
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uBall.value.set(ball.x, ball.height, ball.z);
    uniforms.swardRise.value = rise;
    updateGrassWindResponse(uniforms, sim.wind, dt);
    uniforms.uPlayerCount.value = selectGrassChunkContacts(
      sim.players,
      camera.position.x,
      camera.position.z,
      FAR_RANGE,
      FAR_RANGE,
      uniforms.uPlayers.value,
    );
    // A still lens keeps its cells; a cut selects new ones in the same frame.
    camera.updateMatrixWorld();
    if (!lensMoved(view.last, camera, size.height)) return;
    view.product.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    view.frustum.setFromProjectionMatrix(view.product);
    view.frustum.planes.forEach(({ normal, constant }, index) => {
      view.planes.set([normal.x, normal.y, normal.z, constant], index * 4);
    });
    uniforms.swardPixel.value =
      2 / (camera.projectionMatrix.elements[5]! * Math.max(1, size.height));
    LAYERS.forEach(({ cell, capacity, range }, index) => {
      const mesh = meshes[index]!;
      const { count, reach } = selectSwardCells(
        camera.position,
        view.planes,
        cell.size,
        HALF_X,
        HALF_Z,
        range,
        capacity,
        mesh.instanceMatrix.array as Float32Array,
        view.picked,
      );
      mesh.count = count;
      mesh.visible = count > 0;
      if (cell.far) uniforms.swardReach.value.y = reach;
      else uniforms.swardReach.value.x = reach;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    });
  });
  return (
    <group ref={censusRef("grass")} dispose={null}>
      {meshes.map((mesh, index) => (
        <primitive key={index} object={mesh} />
      ))}
    </group>
  );
}

const FAR_RANGE = LAYERS[1].range;

function lensMoved(last: Float32Array, camera: THREE.Camera, height: number): boolean {
  const world = camera.matrixWorld.elements;
  const zoom = camera.projectionMatrix.elements[5]!;
  let moved = last[16] !== Math.fround(zoom) || last[17] !== height;
  for (let i = 0; i < 16 && !moved; i += 1) moved = Math.fround(world[i]!) !== last[i];
  if (!moved) return false;
  last.set(world);
  last[16] = zoom;
  last[17] = height;
  return true;
}
