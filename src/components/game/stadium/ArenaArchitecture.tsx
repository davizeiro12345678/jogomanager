import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  CAMERA_SIDE_ROOF_BATCH_USER_DATA,
  shouldShowCameraSideRoof,
} from "@/game/stadium-near-roof-visibility";

import { buildArenaArchitecture } from "@/components/game/stadium/arena-architecture-builder";

/** Circulation details and braced roof bays are baked once into three draws. */
export function ArenaArchitecture({
  rings,
  family,
  roof,
  color,
  night,
  stands,
}: {
  family: import("@/game/venue-profile").VenueFamily;
  roof: import("@/game/customStyle").RoofKind;
  rings: number;
  color: string;
  night: boolean;
  stands: "boxed" | "modelled";
}) {
  const data = useMemo(
    () => buildArenaArchitecture(rings, color, night, family, roof, stands),
    [rings, color, night, family, roof, stands],
  );
  const cameraSide = useRef<THREE.Group>(null);
  const direction = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const group = cameraSide.current;
    if (!group) return;
    camera.getWorldDirection(direction);
    group.visible = shouldShowCameraSideRoof(camera.position, direction, rings);
  });
  useEffect(
    () => () => {
      data.meshes.forEach((mesh) => mesh.geometry.dispose());
      data.cameraSideMeshes.forEach((mesh) => mesh.geometry.dispose());
      data.materials.forEach((material) => material.dispose());
    },
    [data],
  );
  return (
    <group dispose={null}>
      {data.meshes.map((mesh, i) => (
        <mesh key={i} geometry={mesh.geometry} material={mesh.material} />
      ))}
      <group ref={cameraSide} userData={CAMERA_SIDE_ROOF_BATCH_USER_DATA}>
        {data.cameraSideMeshes.map((mesh, i) => (
          <mesh key={i} geometry={mesh.geometry} material={mesh.material} />
        ))}
      </group>
    </group>
  );
}
