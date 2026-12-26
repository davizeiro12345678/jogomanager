import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import type { SimView } from "@/game/sim";
import { createGoalNetSurface, restingNet } from "@/game/goal-net-surface";

export function GoalNet({
  side,
  sim,
  material,
  quality,
  lit = true,
}: {
  side: number;
  sim: SimView;
  material: THREE.Material;
  quality: "alta" | "media" | "baixa";
  /** The material reads the normals of the cloth. */
  lit?: boolean;
}) {
  const { surface, rest } = useMemo(() => {
    const surface = createGoalNetSurface(side, quality, sim);
    return { surface, rest: restingNet(side, surface) };
  }, [side, quality, sim]);
  useEffect(() => () => surface.dispose(), [surface]);
  useFrame(({ clock }, dt) => rest.tick(sim, dt, clock.elapsedTime, lit));
  return (
    <mesh
      geometry={surface.geometry}
      material={material}
      frustumCulled
      onBeforeRender={rest.seen}
    />
  );
}
