import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { retainSkyTexture, skyTexture } from "@/components/game/stadium/textures/sky";
import { type TimeOfDay, type Weather } from "@/game/matchday";

export function SkyDome({
  time,
  weather,
  fine,
}: {
  time: TimeOfDay;
  weather: Weather;
  /** Sharper clouds for a machine that can afford the longer bake. */
  fine: boolean;
}) {
  // Bake weather into the same sky draw on WebGL2 and native WebGPU.
  const overcast = weather === "chuva" || weather === "neve";
  const tex = useMemo(() => skyTexture(time, overcast, fine), [time, overcast, fine]);
  useEffect(() => retainSkyTexture(tex), [tex]);
  if (!tex) return null;
  return (
    <mesh scale={[-1, 1, 1]} renderOrder={1} userData={{ census: "sky" }}>
      <sphereGeometry args={[420, 32, 16]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  );
}
