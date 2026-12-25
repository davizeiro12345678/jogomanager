import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";
import type { RoofKind } from "@/game/customStyle";
import type { TimeOfDay } from "@/game/matchday";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { Quality } from "../Stadium3D";
import { useDisposable } from "../useDisposable";
import { FLOODLIGHT_RACK_HEIGHT, FLOODLIGHTS, floodlightsOn } from "./floodlight-layout";
import { StaticBatch } from "./StaticBatch";
import { lightGlowTexture } from "./textures/light-glow";

function WetSpillInstances({
  haloColor,
  wet,
  glowTexture,
}: {
  haloColor: string;
  wet: number;
  glowTexture: THREE.Texture | null;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { geometry, material } = useDisposable(
    () => ({
      geometry: new THREE.PlaneGeometry(20, 15),
      material: new THREE.MeshBasicMaterial({
        map: glowTexture,
        color: haloColor,
        transparent: true,
        opacity: 0.032 * wet,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: true,
      }),
    }),
    [glowTexture],
  );

  useLayoutEffect(() => {
    material.color.set(haloColor);
    material.opacity = 0.032 * wet;
  }, [material, haloColor, wet]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    FLOODLIGHTS.forEach(({ target }, i) => {
      dummy.position.set(target[0], 0.02, target[2]);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => {
      mesh.dispose();
    };
  }, []);

  return (
    <instancedMesh
      ref={meshRef}
      name="floodlight-wet-spill"
      args={[geometry, material, FLOODLIGHTS.length]}
    />
  );
}

export function Floodlights({
  time,
  quality,
  wet,
  rings,
  roof = "total",
}: {
  time: TimeOfDay;
  quality: Quality;
  wet: number;
  rings?: number;
  /** The lamp bars hang under a roof: no roof over a stand, no bars there. */
  roof?: RoofKind;
}) {
  const budget = useRuntimeSceneBudget();
  const standRings =
    rings ?? Math.min(quality === "alta" ? 14 : quality === "media" ? 9 : 5, budget.propRings);
  const outer = 9 + standRings * 1.5;
  const roofY = 2.0 + standRings * 1.45 + 7;
  const on = floodlightsOn(time);
  const lampColor = time === "entardecer" ? "#ffe2c7" : "#e8f2ff";
  const haloColor = time === "entardecer" ? "#ffd1aa" : "#cfe3ff";
  const lamps = [-2.6, -0.9, 0.9, 2.6];
  const wetStep = wet >= 0.5 ? Math.round(wet * 20) : 0;
  const glowTexture = lightGlowTexture();

  const shared = useDisposable(
    () => ({
      mastGeo: new THREE.CylinderGeometry(0.5, 0.9, 28, 8),
      mastMat: new THREE.MeshStandardMaterial({
        color: "#252c33",
        roughness: 0.85,
        metalness: 0.35,
      }),
      ringGeo: new THREE.TorusGeometry(0.85, 0.07, 4, 10),
      ringMat: new THREE.MeshStandardMaterial({
        color: "#39424b",
        roughness: 0.8,
        metalness: 0.4,
      }),
      rackGeo: new THREE.BoxGeometry(8.6, 3.6, 0.6),
      lampGeo: new THREE.BoxGeometry(1.5, 1.3, 0.3),
      ringBarLongGeo: new THREE.BoxGeometry(11.4, 0.24, 0.16),
      ringBarEndGeo: new THREE.BoxGeometry(0.16, 0.24, 9.8),
      ringBarCornerGeo: new THREE.BoxGeometry(13.5, 0.24, 0.16),
      lampMat: new THREE.MeshStandardMaterial({
        color: "#f5f8ff",
        emissive: on ? lampColor : "#2b3138",
        emissiveIntensity: on ? (time === "entardecer" ? 2.8 : 3.6) : 0,
        toneMapped: false,
      }),
      spriteMat: new THREE.SpriteMaterial({
        map: glowTexture,
        color: haloColor,
        opacity: time === "entardecer" ? 0.14 : 0.18,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    }),
    [on, lampColor, haloColor, time, glowTexture],
  );

  return (
    <StaticBatch
      immutable
      signature={`floodlights:${time}:${quality}:${wetStep}:${standRings}:${roof}`}
    >
      {FLOODLIGHTS.map(({ x, z, yaw }, i) => {
        return (
          <group key={i} position={[x, 0, z]} rotation={[0, yaw, 0]}>
            {/* mastro treliçado */}
            <mesh position={[0, 14, 0]} geometry={shared.mastGeo} material={shared.mastMat} />
            {[0, 1, 2, 3].map((k) => (
              <mesh
                key={k}
                position={[0, 6 + k * 6, 0]}
                geometry={shared.ringGeo}
                material={shared.ringMat}
              />
            ))}
            {/* rack com lâmpadas individuais */}
            <mesh
              position={[0, FLOODLIGHT_RACK_HEIGHT, 0]}
              geometry={shared.rackGeo}
              material={shared.ringMat}
            />
            {lamps.map((lx) =>
              [0.85, -0.85].map((ly) => (
                <mesh
                  key={`${lx}${ly}`}
                  position={[lx, FLOODLIGHT_RACK_HEIGHT + ly, 0.45]}
                  geometry={shared.lampGeo}
                  material={shared.lampMat}
                />
              )),
            )}
            {on && (
              <sprite
                position={[0, FLOODLIGHT_RACK_HEIGHT, 0]}
                scale={[30, 30, 1]}
                material={shared.spriteMat}
              />
            )}
          </group>
        );
      })}
      {/* Continuous upper-fascia stadium ring-light LED bars (0 extra draws via lampMat). */}
      {on && roof !== "aberto" && (
        <group>
          {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((slot) => (
            <mesh
              key={`rl-n-${slot}`}
              position={[slot * 14, roofY - 0.52, -(FIELD_Z + outer - 1.85)]}
              geometry={shared.ringBarLongGeo}
              material={shared.lampMat}
            />
          ))}
          {(roof === "total" ? [-1, 1] : []).map((side) =>
            [-3, -2, -1, 0, 1, 2, 3].map((slot) => (
              <mesh
                key={`rl-e-${side}-${slot}`}
                position={[side * (FIELD_X + outer - 1.85), roofY - 0.52, slot * 12.2]}
                geometry={shared.ringBarEndGeo}
                material={shared.lampMat}
              />
            )),
          )}
          {(roof === "total"
            ? [
                [-1, -1],
                [1, -1],
              ]
            : []
          ).map(([sx, sz], i) => (
            <mesh
              key={`rl-c-${i}`}
              position={[
                sx! * (FIELD_X + outer - 1.9),
                roofY - 0.52,
                sz! * (FIELD_Z + outer - 1.9),
              ]}
              rotation={[0, (sx! * sz! * Math.PI) / 4, 0]}
              geometry={shared.ringBarCornerGeo}
              material={shared.lampMat}
            />
          ))}
        </group>
      )}
      {/* The spill fades at the edges and follows the illuminated patch of wet turf. */}
      {on && quality === "alta" && wet >= 0.5 && (
        <WetSpillInstances haloColor={haloColor} wet={wet} glowTexture={glowTexture} />
      )}
    </StaticBatch>
  );
}
