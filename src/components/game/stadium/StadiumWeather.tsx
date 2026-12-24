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

const SPLASH_RADIUS = 34;

/** 1-draw GPU-driven pitch rain impact crowns, camera-wrapped within 34m (zero CPU loop). */
function RainSplashes({ count, fixtureKey }: { count: number; fixtureKey: string }) {
  const resources = useMemo(() => {
    const base = new THREE.PlaneGeometry(0.15, 0.15);
    base.rotateX(-Math.PI / 2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index;
    for (const [key, attr] of Object.entries(base.attributes)) {
      geometry.setAttribute(key, attr);
    }
    const maxCount = 320;
    const offsets = new Float32Array(maxCount * 2);
    const phases = new Float32Array(maxCount);
    for (let i = 0; i < maxCount; i++) {
      const rand = createStadiumCosmeticRng(fixtureKey, "rain-splash", i);
      offsets[i * 2] = (rand() * 2 - 1) * SPLASH_RADIUS;
      offsets[i * 2 + 1] = (rand() * 2 - 1) * SPLASH_RADIUS;
      phases[i] = rand();
    }
    geometry.setAttribute("aSplashOffset", new THREE.InstancedBufferAttribute(offsets, 2));
    geometry.setAttribute("aSplashPhase", new THREE.InstancedBufferAttribute(phases, 1));
    geometry.instanceCount = maxCount;
    const uTime = { value: 0 };
    const fieldHalfX = (FIELD_X + 5.5).toFixed(1);
    const fieldHalfZ = (FIELD_Z + 5.5).toFixed(1);
    const wrapSpan = (SPLASH_RADIUS * 2).toFixed(1);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime,
        uColor: { value: new THREE.Color("#b8d4ec") },
      },
      vertexShader: /* glsl */ `
        attribute vec2 aSplashOffset;
        attribute float aSplashPhase;
        uniform float uTime;
        varying vec2 vSplashUv;
        varying float vLife;
        varying float vInside;

        void main() {
          vSplashUv = uv;
          float speed = 2.2 + fract(aSplashPhase * 13.7) * 1.3;
          float life = fract(uTime * speed + aSplashPhase);
          vLife = life;
          float cycle = floor(uTime * speed + aSplashPhase);
          vec2 jitter = vec2(
            fract(sin(cycle * 12.9898 + aSplashPhase * 78.233) * 43758.5453) - 0.5,
            fract(sin(cycle * 93.9898 + aSplashPhase * 29.137) * 28461.2317) - 0.5
          ) * 6.0;
          vec2 rel = aSplashOffset + jitter;
          vec2 worldXZ = floor((cameraPosition.xz - rel) / ${wrapSpan} + 0.5) * ${wrapSpan} + rel;
          float inX = step(abs(worldXZ.x), ${fieldHalfX});
          float inZ = step(abs(worldXZ.y), ${fieldHalfZ});
          float camDist = length(vec3(worldXZ.x, 0.0, worldXZ.y) - cameraPosition);
          float camGuard = smoothstep(2.2, 4.5, camDist);
          float camFade = 1.0 - smoothstep(16.0, 30.0, length(worldXZ - cameraPosition.xz));
          vInside = inX * inZ * camFade * camGuard;
          float radiusScale = (0.32 + life * 0.85) * (0.72 + fract(aSplashPhase * 7.1) * 0.46);
          vec3 pos = vec3(
            position.x * radiusScale + worldXZ.x,
            0.02 + sin(life * 3.14159265) * 0.02,
            position.z * radiusScale + worldXZ.y
          );
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec2 vSplashUv;
        varying float vLife;
        varying float vInside;

        void main() {
          if (vInside < 0.01) discard;
          vec2 p = vSplashUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ringPos = 0.18 + vLife * 0.68;
          float ring = smoothstep(0.16, 0.0, abs(r - ringPos));
          float crown = smoothstep(0.26, 0.0, r) * (1.0 - smoothstep(0.0, 0.32, vLife));
          float fade = sin(vLife * 3.14159265) * (1.0 - vLife * 0.55);
          float alpha = (ring * 0.48 + crown * 0.64) * fade * vInside * 0.34;
          if (alpha < 0.008) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    base.dispose();
    return { geometry, material, uTime };
  }, [fixtureKey]);

  useLayoutEffect(() => {
    resources.geometry.instanceCount = Math.min(320, Math.max(0, count));
  }, [resources, count]);

  useLayoutEffect(() => {
    return () => {
      resources.geometry.dispose();
      resources.material.dispose();
    };
  }, [resources]);

  useFrame((_, rawDt) => {
    resources.uTime.value += Math.min(rawDt, 0.05);
  });

  return (
    <mesh
      name="rain-splashes"
      geometry={resources.geometry}
      material={resources.material}
      frustumCulled={false}
      renderOrder={2}
    />
  );
}

function GpuWeather({ rain, windX, windZ, count, fixtureKey }: WeatherLayerProps) {
  const resources = useMemo(() => {
    const drops = createWeatherDrops(fixtureKey);
    const geometry = createWeatherParticleGeometry(drops, rain);
    const time = { value: 0 };
    const airflow = { value: new THREE.Vector2() };
    const material = new THREE.MeshBasicMaterial({
      color: rain ? "#e2f1ff" : "#ffffff",
      transparent: true,
      opacity: rain ? 0.52 : 0.84,
      depthWrite: false,
    });
    material.customProgramCacheKey = () => (rain ? "stadium-rain-v5" : "stadium-snow-v2");
    material.onBeforeCompile = (shader) => {
      shader.uniforms["precipitationTime"] = time;
      shader.uniforms["precipitationWind"] = airflow;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec3 weatherStart; attribute vec2 weatherMotion;\n" +
            "uniform float precipitationTime; uniform vec2 precipitationWind;\n" +
            (rain
              ? "varying vec2 vRainUv; varying float vRainGlint; varying float vCamGuard;"
              : "varying float vSnowFade;"),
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
        float depthLayer = fract(phase * 11.3);
        float gust = ${rain ? "1.0 + 0.36 * sin(precipitationTime * 0.7 + weatherStart.x * 0.08 + weatherStart.z * 0.045)" : "1.0 + 0.25 * sin(precipitationTime * 1.1 + weatherStart.x * 0.12)"};
        vec2 gustWind = precipitationWind * gust;
        transformed.xy *= ${rain ? "vec2(0.95 + depthLayer * 0.32, 0.92 + depthLayer * 0.36) + shape * vec2(0.45, 0.68)" : "vec2(0.74, 0.32) + shape * vec2(0.52, 0.27)"};
        float tilt = (shape - 0.5) * ${rain ? "0.14" : "0.16"};
        mat2 rotation = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt));
        transformed.xy = rotation * transformed.xy;
        transformed.xz -= gustWind * transformed.y * ${rain ? "0.31" : "0.0"};
        vec2 bounds = vec2(${(FIELD_X + 26).toFixed(1)}, ${(FIELD_Z + 24).toFixed(1)});
        vec2 drift = vec2(
          gustWind.x * age * ${rain ? "5.2" : "1.6"},
          gustWind.y * age * ${rain ? "5.2" : "1.6"} + ${rain ? "0.0" : "sin(phase + height * 0.38) * 0.85"}
        );
        vec2 center = mod(weatherStart.xz + drift + vec2(12.819, 18.423) * lap + bounds, bounds * 2.0) - bounds;
        float camDist = length(vec3(center.x, height, center.y) - cameraPosition);
        float camGuard = smoothstep(2.4, 5.4, camDist);
        ${
          rain
            ? `vec2 corner = vec2(${(FIELD_X + 20).toFixed(1)}, ${(FIELD_Z + 22).toFixed(1)}); float dFlood = length(abs(center) - corner); vRainGlint = exp(-dFlood * 0.042) * smoothstep(1.5, 21.0, height) * (0.48 + 0.52 * fract(phase * 9.3)); vCamGuard = camGuard * (0.58 + 0.42 * depthLayer) * (1.0 - 0.56 * smoothstep(28.0,82.0,camDist));`
            : "vSnowFade = camGuard * (0.65 + 0.35 * depthLayer);"
        }
        // Face the ribbon towards the lens even behind the goal, where
        // world-XY rain was nearly invisible. Keep the wind in world space.
        vec2 toEye = cameraPosition.xz - center;
        vec2 across = vec2(toEye.y, -toEye.x) / max(length(toEye), 0.01);
        transformed.xz += (across - vec2(1.0,0.0)) * (transformed.x + gustWind.x * transformed.y * ${rain ? "0.31" : "0.0"});
        transformed += vec3(center.x, height, center.y);`,
        );
      if (rain) {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nvarying vec2 vRainUv; varying float vRainGlint; varying float vCamGuard;",
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            float streakY = sin(clamp(vRainUv.y, 0.0, 1.0) * 3.14159265);
            float streakX = 1.0 - smoothstep(0.15, 0.5, abs(vRainUv.x - 0.5));
            float dropHead = 1.0 - smoothstep(0.045, 0.24, abs(vRainUv.y - 0.21));
            diffuseColor.a *= (streakY * streakY * 0.91 + dropHead * 0.38) * streakX * vCamGuard;
            diffuseColor.rgb *= 1.0 + vRainGlint * 1.45;
            diffuseColor.a *= 0.86 + vRainGlint * 0.98;`,
          );
      } else {
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying float vSnowFade;")
          .replace(
            "#include <map_fragment>",
            "#include <map_fragment>\ndiffuseColor.a *= vSnowFade;",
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
  const splashCount = rain ? Math.min(320, Math.max(160, Math.round(count * 0.16))) : 0;
  return (
    <>
      <mesh geometry={resources.geometry} material={resources.material} frustumCulled={false} />
      {rain && splashCount > 0 ? (
        <RainSplashes count={splashCount} fixtureKey={fixtureKey} />
      ) : null}
    </>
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

/**
 * Marcação do campo pintada: um plano com a textura de cal por cima do
 * gramado. Substitui as antigas linhas de 1 pixel, que serrilhavam e
 * pareciam desenho técnico.
 */
/** Rede em losango, com nós — usada como alphaMap (recorte real, não plano leitoso). */
