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
      (quality === "alta" ? (rain ? 2600 : 1500) : rain ? 1100 : 700) * partScale * density,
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

function GpuWeather({ rain, windX, windZ, count, fixtureKey }: WeatherLayerProps) {
  const resources = useMemo(() => {
    const drops = createWeatherDrops(fixtureKey);
    const geometry = createWeatherParticleGeometry(drops, rain);
    const time = { value: 0 };
    const airflow = { value: new THREE.Vector2() };
    const material = new THREE.MeshBasicMaterial({
      color: rain ? "#cfe6ff" : "#ffffff",
      transparent: true,
      opacity: rain ? 0.35 : 0.8,
      depthWrite: false,
    });
    material.customProgramCacheKey = () => (rain ? "stadium-rain-v2" : "stadium-snow-v1");
    material.onBeforeCompile = (shader) => {
      shader.uniforms["precipitationTime"] = time;
      shader.uniforms["precipitationWind"] = airflow;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec3 weatherStart; attribute vec2 weatherMotion;\n" +
            "uniform float precipitationTime; uniform vec2 precipitationWind;\n" +
            (rain ? "varying vec2 vRainUv; varying float vRainGlint;" : ""),
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        ${rain ? "vRainUv = vec2(position.x / 0.03 + 0.5, position.y / 0.85 + 0.5);" : ""}
        float travel = precipitationTime * weatherMotion.x * ${rain ? "34.0" : "2.4"};
        float height = mod(weatherStart.y - travel, 34.0);
        float age = (34.0 - height) / (weatherMotion.x * ${rain ? "34.0" : "2.4"});
        float lap = floor((travel - weatherStart.y) / 34.0) + 1.0;
        float phase = weatherMotion.y;
        float shape = fract(phase * 4.7);
        transformed.xy *= ${rain ? "vec2(0.78, 0.68) + shape * vec2(0.42, 0.55)" : "vec2(0.74, 0.32) + shape * vec2(0.52, 0.27)"};
        float tilt = (shape - 0.5) * ${rain ? "0.12" : "0.16"};
        mat2 rotation = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt));
        transformed.xy = rotation * transformed.xy;
        transformed.xz -= precipitationWind * transformed.y * ${rain ? "0.28" : "0.0"};
        vec2 bounds = vec2(${(FIELD_X + 26).toFixed(1)}, ${(FIELD_Z + 24).toFixed(1)});
        vec2 drift = vec2(
          precipitationWind.x * age * ${rain ? "5.0" : "1.6"},
          precipitationWind.y * age * ${rain ? "5.0" : "1.6"} + ${rain ? "0.0" : "sin(phase + height * 0.38) * 0.85"}
        );
        vec2 center = mod(weatherStart.xz + drift + vec2(12.819, 18.423) * lap + bounds, bounds * 2.0) - bounds;
        ${rain ? `vec2 corner = vec2(${(FIELD_X + 20).toFixed(1)}, ${(FIELD_Z + 22).toFixed(1)}); float dFlood = length(abs(center) - corner); vRainGlint = exp(-dFlood * 0.045) * smoothstep(2.0, 22.0, height) * (0.45 + 0.55 * fract(phase * 9.3));` : ""}
        transformed += vec3(center.x, height, center.y);`,
        );
      if (rain) {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nvarying vec2 vRainUv; varying float vRainGlint;",
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            float streakY = sin(clamp(vRainUv.y, 0.0, 1.0) * 3.14159265);
            float streakX = 1.0 - smoothstep(0.15, 0.5, abs(vRainUv.x - 0.5));
            diffuseColor.a *= streakY * streakY * streakX;
            diffuseColor.rgb *= 1.0 + vRainGlint * 0.55;
            diffuseColor.a *= 0.85 + vRainGlint * 0.45;`,
          );
      }
    };
    return { geometry, material, time, airflow };
  }, [fixtureKey, rain]);
  useLayoutEffect(() => {
    return () => {
      resources.geometry.dispose();
      resources.material.dispose();
    };
  }, [resources]);
  useLayoutEffect(() => {
    resources.geometry.instanceCount = count;
    resources.airflow.value.set(windX, windZ);
  }, [resources, count, windX, windZ]);
  useFrame((_, rawDt) => {
    resources.time.value += Math.min(rawDt, 0.05);
  });
  return <mesh geometry={resources.geometry} material={resources.material} frustumCulled={false} />;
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

/**
 * Marcação do campo pintada: um plano com a textura de cal por cima do
 * gramado. Substitui as antigas linhas de 1 pixel, que serrilhavam e
 * pareciam desenho técnico.
 */
/** Rede em losango, com nós — usada como alphaMap (recorte real, não plano leitoso). */
