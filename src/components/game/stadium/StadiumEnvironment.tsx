import { Lightformer } from "@react-three/drei";
import { LightboxEnvironment } from "@/components/game/LightboxEnvironment";
import { memo } from "react";
import { TYPICAL_REFLECTION } from "@/game/graphics/material-environment";
import { matchLighting } from "@/game/match-lighting";
import type { TimeOfDay, Weather } from "@/game/matchday";
import type { Quality } from "./quality";

const CORNER_FLOODLIGHT_SPOTS = [
  [-32, 18, -24],
  [32, 18, -24],
  [-32, 18, 24],
  [32, 18, 24],
] as const;

/** Keep the one-frame IBL capture independent of goal/replay state. Drei
 * recaptures when its children change, even when frames is fixed at one. */
export const StadiumEnvironment = memo(function StadiumEnvironment({
  time,
  weather,
  quality,
  textureScale,
}: {
  time: TimeOfDay;
  weather: Weather;
  quality: Quality;
  textureScale: number;
}) {
  if (quality === "baixa") return null;
  const lighting = matchLighting(time, weather, false);
  const floodlightActive = time === "noite" || time === "entardecer";
  return (
    <LightboxEnvironment
      resolution={Math.round((quality === "alta" ? 128 : 64) * textureScale)}
      environmentIntensity={TYPICAL_REFLECTION}
    >
      <color attach="background" args={[lighting.sky]} />
      <Lightformer
        intensity={
          quality === "media" && time === "dia" && (weather === "seco" || weather === "molhado")
            ? 1.38
            : lighting.environmentKey
        }
        color={lighting.keyColor}
        position={[0, 24, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[60, 60, 1]}
      />
      {floodlightActive ? (
        CORNER_FLOODLIGHT_SPOTS.map((position, index) => (
          <Lightformer
            key={index}
            intensity={time === "noite" ? 6.0 : 3.2}
            color={lighting.keyColor}
            position={position}
            target={[0, 0, 0]}
            scale={[8, 4, 1]}
          />
        ))
      ) : (
        <>
          <Lightformer
            intensity={1.2}
            color="#dceaff"
            position={[-30, 14, 0]}
            rotation-y={Math.PI / 2}
            scale={[60, 8, 1]}
          />
          <Lightformer
            intensity={1.2}
            color="#dceaff"
            position={[30, 14, 0]}
            rotation-y={-Math.PI / 2}
            scale={[60, 8, 1]}
          />
        </>
      )}
      <Lightformer
        intensity={time === "noite" ? 0.4 : 0.8}
        color={
          time === "entardecer" && weather !== "chuva" && weather !== "neve" ? "#ff9b5c" : "#d5e3ef"
        }
        position={[0, 6, -40]}
        scale={[60, 8, 1]}
      />
      <Lightformer
        intensity={weather === "neve" ? 0.85 : 0.45}
        color={lighting.groundColor}
        position={[0, -18, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[120, 120, 1]}
      />
    </LightboxEnvironment>
  );
});
