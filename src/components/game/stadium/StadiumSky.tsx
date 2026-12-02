import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { retainSkyTexture, skyTexture } from "@/components/game/stadium/textures/sky";
import { type TimeOfDay, type Weather } from "@/game/matchday";

export function SkyDome({ time, weather }: { time: TimeOfDay; weather: Weather }) {
  // Bake weather into the same sky draw on WebGL2 and native WebGPU.
  const overcast = weather === "chuva" || weather === "neve";
  const tex = useMemo(() => skyTexture(time, overcast), [time, overcast]);
  useEffect(() => retainSkyTexture(tex), [tex]);
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.0035;
  });
  if (!tex) return null;
  return (
    <mesh ref={ref} scale={[-1, 1, 1]} userData={{ census: "sky" }}>
      <sphereGeometry args={[420, 48, 28]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  );
}
