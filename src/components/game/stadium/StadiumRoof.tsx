import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  CAMERA_SIDE_ROOF_BATCH_USER_DATA,
  shouldShowCameraSideRoof,
} from "@/game/stadium-near-roof-visibility";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { stadiumRoofStructure } from "@/game/stadium-structure";
import { StaticBatch } from "./StaticBatch";
import { createRoofSoffit } from "./textures/roof-soffit";

export function StadiumRoof({ rings }: { rings: number }) {
  const outer = 9 + rings * 1.5;
  const depth = 12;
  const height = 2.0 + rings * 1.45 + 7;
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
    long?.repeat.set(Math.round((FIELD_X * 2 + 34) / 2.5), 3);
    end?.repeat.set(4, Math.round((FIELD_Z * 2 + 38) / 5));
    if (end) {
      end.center.set(0.5, 0.5);
      end.rotation = Math.PI / 2;
      end.needsUpdate = true;
    }
    return { long, end };
  }, []);
  useEffect(
    () => () => {
      soffit.long?.dispose();
      soffit.end?.dispose();
    },
    [soffit],
  );
  const cameraSide = useRef<THREE.Group>(null);
  const direction = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const group = cameraSide.current;
    if (!group) return;
    camera.getWorldDirection(direction);
    group.visible = shouldShowCameraSideRoof(camera.position, direction, rings);
  });

  return (
    <>
      <StaticBatch immutable signature={`roof:${rings}`}>
        <mesh geometry={structure}>
          <meshStandardMaterial color="#5a6672" roughness={0.7} metalness={0.35} />
        </mesh>
        {[-1].map((z) => (
          <group key={`rz${z}`}>
            <mesh position={[0, height, z * (FIELD_Z + outer + depth / 2 - 2)]}>
              <boxGeometry args={[FIELD_X * 2 + 36, 0.6, depth]} />
              <meshStandardMaterial color="#4b5661" roughness={0.75} metalness={0.25} />
            </mesh>
            {/* forro iluminado por baixo */}
            <mesh
              position={[0, height - 0.42, z * (FIELD_Z + outer + depth / 2 - 2)]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[FIELD_X * 2 + 34, depth - 1]} />
              <meshStandardMaterial
                map={soffit.long}
                color={soffit.long ? "#e2e7ed" : "#20272e"}
                emissive="#8fb6d8"
                emissiveIntensity={0.09}
                roughness={0.79}
                metalness={0.19}
              />
            </mesh>
          </group>
        ))}
        {[-1, 1].map((x) => (
          <group key={`rx${x}`}>
            <mesh position={[x * (FIELD_X + outer + depth / 2 - 2), height, 0]}>
              <boxGeometry args={[depth, 0.6, FIELD_Z * 2 + 40]} />
              <meshStandardMaterial color="#4b5661" roughness={0.75} metalness={0.25} />
            </mesh>
            <mesh
              position={[x * (FIELD_X + outer + depth / 2 - 2), height - 0.42, 0]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[depth - 1, FIELD_Z * 2 + 38]} />
              <meshStandardMaterial
                map={soffit.end}
                color={soffit.end ? "#e2e7ed" : "#20272e"}
                emissive="#8fb6d8"
                emissiveIntensity={0.09}
                roughness={0.79}
                metalness={0.19}
              />
            </mesh>
          </group>
        ))}
        {/* cantos fechados: o estádio deixa de ter buracos nas quinas */}
        {[
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ].map(([sx, sz], i) => (
          <mesh
            key={`c${i}`}
            position={[sx! * (FIELD_X + outer + 2), height, sz! * (FIELD_Z + outer + 2)]}
            rotation={[0, (sx! * sz! * Math.PI) / 4, 0]}
          >
            <boxGeometry args={[26, 0.6, depth]} />
            <meshStandardMaterial color="#49545f" roughness={0.8} metalness={0.2} />
          </mesh>
        ))}
      </StaticBatch>
      {/* Only the camera-facing +Z slab and cantilever steel are dynamic.
        Interior and low cameras retain the complete roof and its supports. */}
      <group ref={cameraSide} userData={CAMERA_SIDE_ROOF_BATCH_USER_DATA}>
        <mesh geometry={cameraSideSteel}>
          <meshStandardMaterial color="#5a6672" roughness={0.7} metalness={0.35} />
        </mesh>
        <mesh position={[0, height, FIELD_Z + outer + depth / 2 - 2]}>
          <boxGeometry args={[FIELD_X * 2 + 36, 0.6, depth]} />
          <meshStandardMaterial color="#4b5661" roughness={0.75} metalness={0.25} />
        </mesh>
        <mesh
          position={[0, height - 0.42, FIELD_Z + outer + depth / 2 - 2]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[FIELD_X * 2 + 34, depth - 1]} />
          <meshStandardMaterial
            map={soffit.long}
            color={soffit.long ? "#e2e7ed" : "#20272e"}
            emissive="#8fb6d8"
            emissiveIntensity={0.09}
            roughness={0.79}
            metalness={0.19}
          />
        </mesh>
      </group>
    </>
  );
}
