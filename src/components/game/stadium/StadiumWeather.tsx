import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useVisual } from "@/game/visual-settings";
import { FIELD_X, FIELD_Z } from "@/game/sim";
import type { WindVector } from "@/game/ball-climate";
import { weatherWindDrift } from "@/game/weather-wind-direction";
import type { Quality } from "../Stadium3D";
import {
  createWeatherParticleGeometry,
  initializeWeatherInstanceMatrices,
  writeWeatherInstancePosition,
} from "@/game/weather-instance-data";
import { advanceWeather, createWeatherMaterial } from "@/game/weather-material";
import {
  createStadiumCosmeticRng,
  createWeatherDrops,
  DEFAULT_STADIUM_FIXTURE,
  poolVisibleCount,
  WEATHER_POOL_CAPACITY,
  type WeatherDrop,
} from "./stadium-cosmetics";

function spawnDrop(drop: WeatherDrop, fixtureKey: string) {
  const rand = createStadiumCosmeticRng(fixtureKey, "weather-drop", drop.index, drop.cycle);
  drop.x = (rand() * 2 - 1) * (FIELD_X + 26);
  drop.y = 30 + rand() * 4;
  drop.z = (rand() * 2 - 1) * (FIELD_Z + 24);
}

export function Weather({
  weather,
  wind,
  windVector,
  quality,
  density = 1,
  fixtureKey = DEFAULT_STADIUM_FIXTURE,
  webgl2 = false,
}: {
  weather: "seco" | "molhado" | "chuva" | "neve";
  wind: number;
  /** The match's real horizontal wind determines precipitation direction. */
  windVector?: WindVector | undefined;
  quality: Quality;
  density?: number;
  fixtureKey?: string;
  webgl2?: boolean;
}) {
  const rain = weather === "chuva";
  const snow = weather === "neve";
  const partScale = useVisual().particles;
  const count = poolVisibleCount(
    Math.round(
      (quality === "alta" ? (rain ? 3400 : 1700) : rain ? 1400 : 800) * partScale * density,
    ),
    WEATHER_POOL_CAPACITY,
  );
  if (count === 0 || (!rain && !snow)) return null;
  const drift = weatherWindDrift(wind, windVector);
  return webgl2 ? (
    <GpuWeather rain={rain} windX={drift.x} windZ={drift.z} count={count} fixtureKey={fixtureKey} />
  ) : (
    <CpuWeather rain={rain} windX={drift.x} windZ={drift.z} count={count} fixtureKey={fixtureKey} />
  );
}

type WeatherLayerProps = {
  rain: boolean;
  windX: number;
  windZ: number;
  count: number;
  fixtureKey: string;
};

/** Drops and splashes in one draw; every drop moves on the GPU. */
function GpuWeather({ rain, windX, windZ, count, fixtureKey }: WeatherLayerProps) {
  const resources = useMemo(
    () => ({
      geometry: createWeatherParticleGeometry(createWeatherDrops(fixtureKey), rain),
      ...createWeatherMaterial(rain),
    }),
    [fixtureKey, rain],
  );
  const { geometry, material, uniforms } = resources;
  useLayoutEffect(
    () => () => {
      resources.geometry.dispose();
      resources.material.dispose();
    },
    [resources],
  );
  useLayoutEffect(() => {
    geometry.instanceCount = count;
  }, [geometry, count]);
  useFrame(({ camera, size, viewport }, rawDt) => {
    advanceWeather(uniforms, rain, windX, windZ, Math.min(rawDt, 0.05));
    uniforms.skyPixel.value =
      2 / (camera.projectionMatrix.elements[5]! * Math.max(1, size.height * viewport.dpr));
  });
  return (
    <mesh
      name="weather"
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={3}
    />
  );
}

function CpuWeather({ rain, windX, windZ, count, fixtureKey }: WeatherLayerProps) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => createWeatherDrops(fixtureKey), [fixtureKey]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    initializeWeatherInstanceMatrices(
      mesh.instanceMatrix.array as Float32Array,
      rain,
      windX,
      windZ,
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.instanceMatrix.needsUpdate = true;
  }, [rain, windX, windZ, fixtureKey]);

  useFrame((_, rawDt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const dt = Math.min(rawDt, 0.05);
    const fall = rain ? 34 : 2.4;
    const matrices = mesh.instanceMatrix.array as Float32Array;
    mesh.count = count;
    for (let i = 0; i < count; i++) {
      const d = drops[i]!;
      d.y -= fall * dt * d.s;
      d.x += windX * dt * (rain ? 5 : 1.6);
      d.z += windZ * dt * (rain ? 5 : 1.6);
      if (!rain) d.z += Math.sin(d.p + d.y * 0.4) * dt * 0.9;
      if (d.y < 0) {
        d.cycle += 1;
        spawnDrop(d, fixtureKey);
      }
      writeWeatherInstancePosition(matrices, i, d.x, d.y, d.z);
    }
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      frustumCulled={false}
      args={[undefined, undefined, WEATHER_POOL_CAPACITY]}
    >
      {rain ? <planeGeometry args={[0.03, 0.85]} /> : <circleGeometry args={[0.05, 5]} />}
      <meshBasicMaterial
        color={rain ? "#cfe6ff" : "#ffffff"}
        transparent
        opacity={rain ? 0.35 : 0.8}
        depthWrite={false}
      />
    </instancedMesh>
  );
}
