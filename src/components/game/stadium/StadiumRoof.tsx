import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { TimeOfDay } from "@/game/matchday";
import {
  CAMERA_SIDE_ROOF_BATCH_USER_DATA,
  shouldShowCameraSideRoof,
} from "@/game/stadium-near-roof-visibility";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { roofOverhang, stadiumRoofStructure } from "@/game/stadium-structure";
import { StaticBatch } from "./StaticBatch";
import { createRoofSoffit } from "./textures/roof-soffit";

type SoffitTone = {
  color: string;
  emissive: string;
  emissiveIntensity: number;
};

const SOFFIT_BY_TIME: Record<TimeOfDay, SoffitTone> = {
  dia: { color: "#cfd8e2", emissive: "#8fb6d8", emissiveIntensity: 0.01 },
  entardecer: { color: "#ead9ca", emissive: "#f2a462", emissiveIntensity: 0.085 },
  noite: { color: "#e2ebf4", emissive: "#7eb8f2", emissiveIntensity: 0.14 },
};

function inferTimeFromBackground(bg: THREE.Scene["background"]): TimeOfDay {
  if (!(bg instanceof THREE.Color)) return "dia";
  const lum = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b;
  if (lum < 0.025) return "noite";
  if (lum < 0.16 && bg.r >= bg.g * 0.82) return "entardecer";
  return "dia";
}

export function StadiumRoof({ rings, time }: { rings: number; time?: TimeOfDay }) {
  const outer = 9 + rings * 1.5;
  const over = roofOverhang(rings);
  const depth = 12 + over;
  const middle = outer + 4 - over / 2;
  const height = 2.0 + rings * 1.45 + 7;
  const longSpan = Math.max(FIELD_X * 2 + 36, FIELD_X * 2 + outer * 2 + 2);
  const endSpan = Math.max(FIELD_Z * 2 + 40, FIELD_Z * 2 + outer * 2 + 2);
  const cornerWidth = Math.max(34, outer * 1.45);
  const cornerDepth = 18;
  const structure = useMemo(
    () => stadiumRoofStructure(rings, FIELD_X, FIELD_Z, "permanent"),
    [rings],
  );
  const cameraSideSteel = useMemo(
    () => stadiumRoofStructure(rings, FIELD_X, FIELD_Z, "camera-side"),
    [rings],
  );
  useEffect(
    () => () => {
      structure.dispose();
      cameraSideSteel.dispose();
    },
    [structure, cameraSideSteel],
  );
  const soffit = useMemo(() => {
    const long = createRoofSoffit();
    const end = long?.clone() ?? null;
    long?.repeat.set(Math.round(longSpan / 2.5), Math.round(depth / 4));
    end?.repeat.set(Math.round(depth / 3), Math.round(endSpan / 5));
    if (end) {
      end.center.set(0.5, 0.5);
      end.rotation = Math.PI / 2;
      end.needsUpdate = true;
    }
    return { long, end };
  }, [longSpan, endSpan, depth]);
  useEffect(
    () => () => {
      soffit.long?.dispose();
      soffit.end?.dispose();
    },
    [soffit],
  );
  const soffitMaterials = useMemo(() => {
    const tone = SOFFIT_BY_TIME[time ?? "dia"];
    const make = (map: THREE.Texture | null) =>
      new THREE.MeshStandardMaterial({
        map,
        color: map ? tone.color : "#20272e",
        emissive: tone.emissive,
        emissiveIntensity: tone.emissiveIntensity,
        roughness: 0.79,
        metalness: 0.19,
      });
    return {
      long: make(soffit.long),
      end: make(soffit.end),
    };
  }, [soffit, time]);
  useEffect(
    () => () => {
      soffitMaterials.long.dispose();
      soffitMaterials.end.dispose();
    },
    [soffitMaterials],
  );
  const appliedTime = useRef<TimeOfDay | null>(time ?? null);
  const cameraSide = useRef<THREE.Group>(null);
  const direction = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, scene }) => {
    const resolvedTime = time ?? inferTimeFromBackground(scene.background);
    if (appliedTime.current !== resolvedTime) {
      appliedTime.current = resolvedTime;
      const tone = SOFFIT_BY_TIME[resolvedTime];
      for (const mat of [soffitMaterials.long, soffitMaterials.end]) {
        if (mat.map) mat.color.set(tone.color);
        mat.emissive.set(tone.emissive);
        mat.emissiveIntensity = tone.emissiveIntensity;
      }
    }
    const group = cameraSide.current;
    if (!group) return;
    camera.getWorldDirection(direction);
    group.visible = shouldShowCameraSideRoof(camera.position, direction, rings);
  });

  return (
    <>
      <StaticBatch immutable signature={time ? `roof:${rings}:${time}` : `roof:${rings}`}>
        <mesh geometry={structure}>
          <meshStandardMaterial color="#5a6672" roughness={0.7} metalness={0.35} />
        </mesh>
        {[-1].map((z) => (
          <group key={`rz${z}`}>
            <mesh position={[0, height, z * (FIELD_Z + middle)]}>
              <boxGeometry args={[longSpan, 0.6, depth]} />
              <meshStandardMaterial color="#4b5661" roughness={0.75} metalness={0.25} />
            </mesh>
            {/* forro iluminado por baixo */}
            <mesh
              position={[0, height - 0.42, z * (FIELD_Z + middle)]}
              rotation={[Math.PI / 2, 0, 0]}
              material={soffitMaterials.long}
            >
              <planeGeometry args={[longSpan - 2, depth - 1]} />
            </mesh>
          </group>
        ))}
        {[-1, 1].map((x) => (
          <group key={`rx${x}`}>
            <mesh position={[x * (FIELD_X + middle), height, 0]}>
              <boxGeometry args={[depth, 0.6, endSpan]} />
              <meshStandardMaterial color="#4b5661" roughness={0.75} metalness={0.25} />
            </mesh>
            <mesh
              // Below the long ceiling, which crosses it at the corners.
              position={[x * (FIELD_X + middle), height - 0.46, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={soffitMaterials.end}
            >
              <planeGeometry args={[depth - 1, endSpan - 2]} />
            </mesh>
          </group>
        ))}
        {/* cantos fechados: cobertura diagonal + forro inferior + testeira traseira */}
        {[
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ].map(([sx, sz], i) => {
          const cx = sx! * (FIELD_X + outer + 2.4 - over);
          const cz = sz! * (FIELD_Z + outer + 2.4 - over);
          const rotY = (sx! * sz! * Math.PI) / 4;
          return (
            <group key={`c${i}`} position={[cx, height, cz]} rotation={[0, rotY, 0]}>
              <mesh>
                <boxGeometry args={[cornerWidth, 0.65, cornerDepth]} />
                <meshStandardMaterial color="#4b5661" roughness={0.75} metalness={0.25} />
              </mesh>
              <mesh
                position={[0, -0.42, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={soffitMaterials.long}
              >
                <planeGeometry args={[cornerWidth - 2, cornerDepth - 1.5]} />
              </mesh>
              <mesh position={[0, -1.45, sz! * (cornerDepth * 0.44)]}>
                <boxGeometry args={[cornerWidth + 2, 2.6, 0.7]} />
                <meshStandardMaterial color="#3c4651" roughness={0.82} metalness={0.22} />
              </mesh>
            </group>
          );
        })}
      </StaticBatch>
      {/* Only the camera-facing +Z slab and cantilever steel are dynamic.
        Interior and low cameras retain the complete roof and its supports. */}
      <group ref={cameraSide} userData={CAMERA_SIDE_ROOF_BATCH_USER_DATA}>
        <mesh geometry={cameraSideSteel}>
          <meshStandardMaterial color="#5a6672" roughness={0.7} metalness={0.35} />
        </mesh>
        <mesh position={[0, height, FIELD_Z + middle]}>
          <boxGeometry args={[longSpan, 0.6, depth]} />
          <meshStandardMaterial color="#4b5661" roughness={0.75} metalness={0.25} />
        </mesh>
        <mesh
          position={[0, height - 0.42, FIELD_Z + middle]}
          rotation={[Math.PI / 2, 0, 0]}
          material={soffitMaterials.long}
        >
          <planeGeometry args={[longSpan - 2, depth - 1]} />
        </mesh>
      </group>
    </>
  );
}
