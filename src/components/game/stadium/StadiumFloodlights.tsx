import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { TimeOfDay } from "@/game/matchday";
import type { Quality } from "../Stadium3D";
import { FLOODLIGHT_RACK_HEIGHT, FLOODLIGHTS, floodlightsOn } from "./floodlight-layout";
import { StaticBatch } from "./StaticBatch";
import { lightGlowTexture } from "./textures/light-glow";

export function Floodlights({
  time,
  quality,
  wet,
}: {
  time: TimeOfDay;
  quality: Quality;
  wet: number;
}) {
  const on = floodlightsOn(time);
  const lampColor = time === "entardecer" ? "#ffe2c7" : "#e8f2ff";
  const haloColor = time === "entardecer" ? "#ffd1aa" : "#cfe3ff";
  const lamps = [-2.6, -0.9, 0.9, 2.6];
  return (
    <StaticBatch immutable signature={`floodlights:${time}:${quality}:${wet}`}>
      {FLOODLIGHTS.map(({ x, z, yaw }, i) => {
        return (
          <group key={i} position={[x, 0, z]} rotation={[0, yaw, 0]}>
            {/* mastro treliçado */}
            <mesh position={[0, 14, 0]} castShadow>
              <cylinderGeometry args={[0.5, 0.9, 28, 8]} />
              <meshStandardMaterial color="#252c33" roughness={0.85} metalness={0.35} />
            </mesh>
            {[0, 1, 2, 3].map((k) => (
              <mesh key={k} position={[0, 6 + k * 6, 0]}>
                <torusGeometry args={[0.85, 0.07, 4, 10]} />
                <meshStandardMaterial color="#39424b" roughness={0.8} metalness={0.4} />
              </mesh>
            ))}
            {/* rack com lâmpadas individuais */}
            <mesh position={[0, FLOODLIGHT_RACK_HEIGHT, 0]}>
              <boxGeometry args={[8.6, 3.6, 0.6]} />
              <meshStandardMaterial color="#39424b" roughness={0.8} metalness={0.4} />
            </mesh>
            {lamps.map((lx) =>
              [0.85, -0.85].map((ly) => (
                <mesh key={`${lx}${ly}`} position={[lx, FLOODLIGHT_RACK_HEIGHT + ly, 0.45]}>
                  <boxGeometry args={[1.5, 1.3, 0.3]} />
                  <meshStandardMaterial
                    color="#f5f8ff"
                    emissive={on ? lampColor : "#2b3138"}
                    emissiveIntensity={on ? (time === "entardecer" ? 2.8 : 3.6) : 0}
                    toneMapped={false}
                  />
                </mesh>
              )),
            )}
            {on && (
              <>
                {/* halo volumétrico curto, apenas em volta do rack */}
                {quality === "alta" && (
                  <mesh position={[0, 26, 0]} rotation={[Math.PI, 0, 0]}>
                    <coneGeometry args={[5.5, 9, 14, 1, true]} />
                    <meshBasicMaterial
                      color={haloColor}
                      transparent
                      opacity={0.05}
                      depthWrite={false}
                      side={THREE.DoubleSide}
                      blending={THREE.AdditiveBlending}
                      toneMapped={false}
                    />
                  </mesh>
                )}

                <sprite position={[0, FLOODLIGHT_RACK_HEIGHT, 0]} scale={[30, 30, 1]}>
                  <spriteMaterial
                    map={lightGlowTexture()}
                    color={haloColor}
                    opacity={time === "entardecer" ? 0.14 : 0.18}
                    transparent
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                    toneMapped={false}
                  />
                </sprite>
                {quality === "alta" && (
                  <pointLight
                    position={[0, 28, 0]}
                    intensity={time === "entardecer" ? 1250 : 1700}
                    distance={230}
                    color={lampColor}
                  />
                )}
              </>
            )}
          </group>
        );
      })}
      {/* The spill fades at the edges and follows the illuminated patch of wet turf. */}
      {on &&
        quality === "alta" &&
        wet >= 0.5 &&
        FLOODLIGHTS.map(({ target }, i) => (
          <mesh
            key={`r${i}`}
            name="floodlight-wet-spill"
            rotation={[-Math.PI / 2, 0, 0]}
            position={[target[0], 0.02, target[2]]}
          >
            <planeGeometry args={[26, 20]} />
            <meshBasicMaterial
              map={lightGlowTexture()}
              color={haloColor}
              transparent
              opacity={0.035 * wet}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}
    </StaticBatch>
  );
}
