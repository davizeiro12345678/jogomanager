// ============================================================================
//  PitchResponse.tsx
//  Resposta do gramado: marcas locais de chute e escorregão.
//
//  Um gramado que não guarda marca nenhuma entrega que o jogo é renderizado,
//  não jogado. Aqui as marcas ficam no campo até o fim da partida (como na
//  vida real) e são escritas numa ÚNICA malha instanciada — 64 marcas custam
//  um desenho, não 64.
//
//  A malha é um anel de memória: quando as 64 vagas acabam, as mais antigas
//  são reaproveitadas. O histórico fica nos buffers da malha, sem cópia CPU.
// ============================================================================

import { useFrame } from "@react-three/fiber";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";
import { censusRef } from "@/game/scene-census";
import type { SimView } from "@/game/sim-contracts";
import { dimUnderStands } from "@/game/stand-shade";
import { createPitchContactSampler } from "./pitch-contact";
import { presentationBall } from "./stadium-ball";
import { createStadiumCosmeticRng, stadiumFixtureKey } from "./stadium-cosmetics";

const MAX_MARKS = 64;

/** Red of an instance colour that no mark on the ground can have. */
const WATER = 2;
const CLODS = 2.3;
const POWDER = 3;
/** Share of a boot mark that closes per second. */
const FADE = 0.28;

/**
 * Two rings of marks in one instanced mesh: scuffs that stay until the final
 * whistle, then what runners leave behind for a moment. Allocates nothing once
 * built, and uploads only the instances written since the last flush. Ranges
 * are never cleared here: the renderer does it after an upload, and a hidden
 * mesh still owes one.
 */
function createMarkRings(geometry: THREE.BufferGeometry, capacity: number, webgl2: boolean) {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const spawn = geometry.getAttribute("aSpawnTime") as THREE.InstancedBufferAttribute;
  const total = capacity * 2;
  let scuffs = 0;
  let live = 0;
  let steps = 0;
  let lastStep = -Infinity;
  let first = total;
  let last = -1;

  const put = (mesh: THREE.InstancedMesh, index: number) => {
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    mesh.setColorAt(index, color);
    first = Math.min(first, index);
    last = Math.max(last, index);
  };
  const putStep = (mesh: THREE.InstancedMesh, now: number) => {
    const index = capacity + steps;
    steps = (steps + 1) % capacity;
    lastStep = now;
    put(mesh, index);
    spawn.setX(index, now);
    spawn.addUpdateRange(index, 1);
    spawn.needsUpdate = true;
  };
  const upload = (attribute: THREE.InstancedBufferAttribute, from: number, count: number) => {
    attribute.addUpdateRange(from * attribute.itemSize, count * attribute.itemSize);
    attribute.needsUpdate = true;
  };

  return {
    /** Hiding the mesh is not enough: the next mark raises the count again and
     * would expose every stale instance. */
    clear(mesh: THREE.InstancedMesh | null) {
      scuffs = live = steps = 0;
      lastStep = -Infinity;
      if (total <= 0) return;
      (spawn.array as Float32Array).fill(-1);
      spawn.addUpdateRange(0, total);
      spawn.needsUpdate = true;
      if (!mesh) return;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor ??= new THREE.InstancedBufferAttribute(new Float32Array(total * 3), 3);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      dummy.position.set(0, -1, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(0);
      color.setRGB(1, 1, 1);
      for (let i = 0; i < total; i++) put(mesh, i);
      this.flush(mesh, 0);
    },
    /** dark: lower = more loose soil. */
    scuff(
      mesh: THREE.InstancedMesh,
      x: number,
      z: number,
      angle: number,
      length: number,
      width: number,
      dark: number,
    ) {
      dummy.position.set(x, 0.015 + scuffs * 0.00002, z);
      dummy.rotation.set(-Math.PI / 2, 0, angle);
      dummy.scale.set(length, width, 1);
      color.setRGB(dark, dark * 0.96, dark * 0.9);
      put(mesh, scuffs);
      scuffs = (scuffs + 1) % capacity;
      live = Math.min(capacity, live + 1);
    },
    /** The mark of a running boot or of the ball, closed again within seconds. */
    step(
      mesh: THREE.InstancedMesh,
      now: number,
      x: number,
      z: number,
      yaw: number,
      width: number,
      length: number,
      snow: boolean,
    ) {
      dummy.position.set(x, 0.012, z);
      dummy.rotation.set(-Math.PI / 2, 0, yaw);
      dummy.scale.set(width, length, 1);
      if (snow) color.setRGB(0.09, 0.18, 0.11);
      else color.setRGB(0.18, 0.34, 0.2);
      putStep(mesh, now);
    },
    /** Water, turf or powder thrown up; the shader reads kind, seed and size.
     * Native WebGPU ignores that shader and would stand a stained card up. */
    splash(
      mesh: THREE.InstancedMesh,
      now: number,
      x: number,
      z: number,
      size: number,
      kind: number,
    ) {
      if (!webgl2) return;
      dummy.position.set(x, 0.012, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      color.setRGB(kind, (steps * 0.618 + now) % 1, size);
      putStep(mesh, now);
    },
    flush(mesh: THREE.InstancedMesh, now: number) {
      // Marks age on the GPU: a frame without a new one uploads nothing.
      mesh.count = now - lastStep < 1 / FADE ? total : live;
      mesh.visible = mesh.count > 0;
      if (last < first) return;
      upload(mesh.instanceMatrix, first, last - first + 1);
      if (mesh.instanceColor) upload(mesh.instanceColor, first, last - first + 1);
      first = total;
      last = -1;
    },
  };
}

/** Textura de arranhão: um borrão com borda irregular, sem simetria. */
function scuffTexture(): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.clearRect(0, 0, size, size);
  // núcleo
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(38,28,16,0.85)");
  grad.addColorStop(0.55, "rgba(52,40,22,0.42)");
  grad.addColorStop(1, "rgba(60,48,28,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  // respingos de terra
  const rand = createStadiumCosmeticRng(undefined, "pitch-scuff-texture");
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const r = 8 + rand() * 22;
    const rad = 0.8 + rand() * 2.2;
    ctx.fillStyle = `rgba(44,34,20,${0.12 + rand() * 0.22})`;
    ctx.beginPath();
    ctx.arc(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Escreve as marcas no campo. Detecta finalização e falta pela mudança nas
 * estatísticas (o `SimView` não expõe o fluxo de eventos). A bola rolando
 * pode dobrar as fibras no shader, mas não deixa um traço permanente.
 */
export const PitchResponse = memo(function PitchResponse({
  sim,
  quality,
  enabled = true,
  snow = false,
  wet = 0,
  webgl2 = true,
}: {
  sim: SimView;
  quality: "alta" | "media" | "baixa";
  enabled?: boolean;
  snow?: boolean;
  wet?: number;
  webgl2?: boolean;
}) {
  const budget = useRuntimeSceneBudget();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const sampler = useRef<ReturnType<typeof createPitchContactSampler> | null>(null);
  const fixtureKey = stadiumFixtureKey(sim.home.clubId, sim.away.clubId);

  const texture = useMemo(() => scuffTexture(), []);
  useEffect(() => () => texture?.dispose(), [texture]);

  const qualityCapacity =
    quality === "baixa" ? 0 : quality === "media" ? Math.round(MAX_MARKS * 0.5) : MAX_MARKS;
  const capacity = Math.round(qualityCapacity * (budget.stage >= 6 ? 0.5 : 1));
  const totalCapacity = capacity * 2;

  const uTime = useMemo(() => ({ value: 0 }), []);
  const geometry = useMemo(() => {
    const value = new THREE.PlaneGeometry(1, 1);
    value.setAttribute(
      "aSpawnTime",
      new THREE.InstancedBufferAttribute(new Float32Array(totalCapacity).fill(-1), 1).setUsage(
        THREE.DynamicDrawUsage,
      ),
    );
    return value;
  }, [totalCapacity]);
  const material = useMemo(() => {
    const value = new THREE.MeshLambertMaterial({
      map: texture,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    value.customProgramCacheKey = () => `pitch-sprint-fade-v12:${webgl2}`;
    value.onBeforeCompile = (shader) => {
      shader.uniforms["uTime"] = uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uTime; attribute float aSpawnTime; varying float sprintFade; varying vec3 vSpray; flat varying float vSprayKind;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          sprintFade = aSpawnTime < 0.0 ? 1.0 : clamp(1.0 - (uTime - aSpawnTime) * ${FADE}, 0.0, 1.0);
          transformed.xy *= sqrt(sprintFade);
          vSpray = vec3(0.0);
          vSprayKind = 0.0;
          #ifdef USE_INSTANCING_COLOR
          if (instanceColor.r > 1.5) {
            // Kicked up by a boot or by the ball, and gone in half a second.
            float age = min((uTime - aSpawnTime) * 2.2, 1.0);
            sprintFade = 1.0 - age * age;
            vSpray = vec3(position.xy, age);
            vSprayKind = (instanceColor.g + 0.01) * (instanceColor.r > 2.5 ? -97.0 : 97.0);
          }
          #endif`,
        )
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          #ifdef USE_INSTANCING_COLOR
          if (vSprayKind != 0.0) {
            // The quad leaves the ground and stands up in front of the lens.
            vec3 foot = (modelMatrix * instanceMatrix[3]).xyz;
            foot += vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x) * position.x * instanceColor.b;
            foot.y += (position.y + 0.5) * instanceColor.b * 0.7;
            mvPosition = viewMatrix * vec4(foot, 1.0);
            gl_Position = projectionMatrix * mvPosition;
          }
          #endif`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying float sprintFade; varying vec3 vSpray; flat varying float vSprayKind;
          #ifndef USE_COLOR
            #define vColor vec3(1.0)
          #endif`,
        )
        .replace(
          "#include <map_fragment>",
          `if (vSprayKind == 0.0) {
            #include <map_fragment>
          }`,
        )
        .replace(
          "#include <color_fragment>",
          `float size = max(0.028, fwidth(vSpray.x) * 0.8);
          if (vSprayKind == 0.0) {
            #include <color_fragment>
            // Pressed snow keeps the rim of the boot: a blur would read as dirt.
            if (vColor.r < 0.1)
              diffuseColor = vec4(0.10, 0.145, 0.19, smoothstep(0.06, 0.17, diffuseColor.a) * 0.6);
          } else if (vSprayKind > 0.0) {
            // A handful of drops, each on an arc of its own. From the gantry they
            // merge into a speck, which must not pass for the ball.
            float drops = 0.0;
            for (int i = 0; i < 9; i++) {
              vec2 toss = fract(sin((float(i) + vSprayKind) * vec2(12.9898, 78.233)) * 437.585);
              vec2 at = vec2((toss.x - 0.5) * 0.9 * vSpray.z,
                (0.6 + 3.0 * toss.y) * vSpray.z * (1.0 - vSpray.z) - 0.46);
              drops += 1.0 - smoothstep(size * 0.5, size * 1.5, length(vSpray.xy - at));
            }
            diffuseColor = vec4(vColor.r < 2.2 ? vec3(0.62, 0.68, 0.74) : vec3(0.045, 0.034, 0.014),
              min(drops, 1.0) * (vColor.r < 2.2 ? 0.75 : 0.95) * min(1.0, 0.04 / size));
          } else {
            float puff = length((vSpray.xy + vec2(0.0, 0.42 - 0.22 * vSpray.z)) * vec2(1.0, 1.7));
            diffuseColor = vec4(0.78, 0.82, 0.87, 0.46 * (1.0 - smoothstep(0.05, 0.16 + 0.3 * vSpray.z, puff)));
          }
          diffuseColor.a *= sprintFade;`,
        );
      // On a damp, clear day drops flew sunlit through the shade of the stands.
      if (webgl2) dimUnderStands(shader);
    };
    return value;
  }, [texture, uTime, webgl2]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  const rings = useMemo(
    () => createMarkRings(geometry, capacity, webgl2),
    [geometry, capacity, webgl2],
  );
  const sprintTimer = useRef(0);
  const beat = useRef(0);
  const lastSlideIds = useRef(new Set<string>());
  const lastSimTime = useRef(sim.time);

  // Used on mount and on every time jump.
  const clearMarks = useCallback(() => {
    sprintTimer.current = beat.current = 0;
    lastSlideIds.current.clear();
    sampler.current = createPitchContactSampler();
    rings.clear(meshRef.current);
  }, [rings]);

  useLayoutEffect(() => {
    clearMarks();
    const mesh = meshRef.current;
    return () => {
      mesh?.dispose();
    };
  }, [clearMarks, enabled, sim]);

  useFrame(({ clock }) => {
    uTime.value = clock.elapsedTime;
    const mesh = meshRef.current;
    if (!enabled || capacity <= 0 || !mesh) return;
    const prevSimTime = lastSimTime.current;
    lastSimTime.current = sim.time;
    if (sim.time < prevSimTime - 0.4 || Math.abs(sim.time - prevSimTime) > 8.0) {
      clearMarks();
      return;
    }
    const now = clock.elapsedTime;
    const soaked = webgl2 && wet > 0.5 && !snow;

    const contact = sampler.current?.(sim);
    if (contact) {
      const { x, z, vx, vz } = sim.ball;
      const rand = createStadiumCosmeticRng(
        fixtureKey,
        "pitch-scuff",
        contact.kind,
        contact.sequence,
      );
      if (contact.kind === "foul") {
        for (let i = 0; i < 3; i++)
          rings.scuff(
            mesh,
            x - 0.26 + rand() * 0.52,
            z - 0.26 + rand() * 0.52,
            rand() * Math.PI,
            0.52 + rand() * 0.34,
            0.16 + rand() * 0.1,
            0.24 + rand() * 0.12,
          );
      } else if (Number.isFinite(vx) && Number.isFinite(vz)) {
        // finalização: leque de arranhões apontando para onde a bola foi
        for (let i = 0; i < 2; i++) {
          const angle = Math.atan2(vz, vx) + (i - 0.5) * 0.16;
          const reach = 0.3 + i * 0.12;
          rings.scuff(
            mesh,
            x + Math.cos(angle) * reach,
            z + Math.sin(angle) * reach,
            -angle,
            0.3 + rand() * 0.35,
            0.1 + rand() * 0.12,
            0.32 + rand() * 0.16,
          );
        }
        // The boot tears a little turf out with the ball.
        rings.splash(mesh, now, x, z, 0.62, snow ? POWDER : CLODS);
      }
    }

    for (const p of sim.players) {
      const slide = p.action === "slide";
      if (!slide && p.action !== "tackle") {
        lastSlideIds.current.delete(p.id);
        continue;
      }
      if (lastSlideIds.current.has(p.id)) continue;
      lastSlideIds.current.add(p.id);
      const yaw = Math.hypot(p.vx, p.vz) > 0.2 ? -Math.atan2(p.vz, p.vx) : 0;
      rings.scuff(mesh, p.x, p.z, yaw, slide ? 1.15 : 0.65, slide ? 0.34 : 0.22, 0.22);
      if (slide) rings.splash(mesh, now, p.x, p.z, 0.8, snow ? POWDER : soaked ? WATER : CLODS);
    }

    // Match time: nobody treads on the grass while the match is paused.
    sprintTimer.current += THREE.MathUtils.clamp(sim.time - prevSimTime, 0, 0.16);
    if (sprintTimer.current > 0.16) {
      sprintTimer.current = 0;
      beat.current += 1;
      const ball = presentationBall(sim);
      const roll = Math.hypot(ball.vx, ball.vz);
      if ((soaked || snow) && ball.height < 0.2 && roll > 5)
        rings.splash(
          mesh,
          now,
          ball.x,
          ball.z,
          Math.min(0.62, 0.2 + roll * 0.02),
          snow ? POWDER : WATER,
        );
      // A ball that rolls through snow draws its own path.
      if (snow && ball.height < 0.2 && roll > 1.5) {
        const x = ball.x - ball.vx * 0.08;
        const z = ball.z - ball.vz * 0.08;
        const yaw = -Math.atan2(ball.vx, ball.vz);
        rings.step(mesh, now, x, z, yaw, 0.3, 0.2 + roll * 0.2, true);
      }
      for (let i = 0; i < sim.players.length; i++) {
        const p = sim.players[i]!;
        const pace = Math.hypot(p.vx, p.vz);
        if (p.sentOff || pace < (snow ? 2.7 : 4.4)) continue;
        const size = 0.3 + Math.min(0.3, pace * 0.04);
        // Water closes over a boot mark at once and jumps out of it instead.
        if (soaked) {
          rings.splash(mesh, now, p.x, p.z, size, WATER);
          continue;
        }
        // Every other beat is one stride, left boot and right boot in turn: more
        // marks than that would push each other out before they fade.
        const stride = (i + beat.current) % 4;
        if (stride % 2 === 0) {
          if (snow && stride === 0 && pace > 4.4) rings.splash(mesh, now, p.x, p.z, size, POWDER);
          continue;
        }
        const side = ((stride - 2) * 0.12) / pace;
        const print = snow
          ? Math.min(0.6, 0.2 + pace * 0.06)
          : 0.22 + Math.min(0.36, (pace - 4.4) * 0.13);
        rings.step(
          mesh,
          now,
          p.x - p.vz * side,
          p.z + p.vx * side,
          -Math.atan2(p.vx, p.vz),
          print * (snow ? 0.36 : 0.5),
          print,
          snow,
        );
      }
    }
    rings.flush(mesh, now);
  });

  if (!enabled || totalCapacity <= 0 || !texture) return null;

  return (
    <group ref={censusRef("grass")} name="pitch-response">
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, totalCapacity]}
        frustumCulled={false}
        renderOrder={1}
        visible={false}
      >
        <primitive object={geometry} attach="geometry" />
        <primitive object={material} attach="material" />
      </instancedMesh>
    </group>
  );
});

export default PitchResponse;
