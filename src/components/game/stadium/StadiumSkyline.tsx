import { memo } from "react";
import * as THREE from "three";
import type { TimeOfDay } from "@/game/matchday";
import { useDisposable } from "../useDisposable";
import { paintTown } from "./textures/town";

const RADIUS = 150;
/** Metres the painted band stands above the street. */
const RISE = 56;

/** The town around an open ground: one band of street and buildings, one draw. */
export const Skyline = memo(function Skyline({ time, club }: { time: TimeOfDay; club: string }) {
  const map = useDisposable(() => paintTown(time, club), [time, club]);
  const geometry = useDisposable(() => {
    const at = (radius: number, y: number) => new THREE.Vector2(radius, y);
    const band = new THREE.LatheGeometry([at(40, -0.3), at(RADIUS, -0.3), at(RADIUS, RISE)], 48);
    const uv = band.getAttribute("uv");
    const { array } = band.getAttribute("position");
    for (let i = 0; i < uv.count; i++) uv.setY(i, array[i * 3 + 1]! > 0 ? 1 : 0.004);
    return band;
  }, []);
  if (!map) return null;
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial map={map} alphaTest={0.5} side={THREE.DoubleSide} fog={time !== "noite"} />
    </mesh>
  );
});
