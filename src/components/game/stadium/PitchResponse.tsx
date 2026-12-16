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
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";
import { censusRef } from "@/game/scene-census";
import type { SimView } from "@/game/sim-contracts";
import { createPitchContactSampler } from "./pitch-contact";
import { createStadiumCosmeticRng, stadiumFixtureKey } from "./stadium-cosmetics";

const MAX_MARKS = 64;

interface Mark {
  x: number;
  z: number;
  /** rotação no plano do chão */
  angle: number;
  /** comprimento (rastro) e largura */
  length: number;
  width: number;
  /** tom: mais escuro = terra solta */
  dark: number;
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
}: {
  sim: SimView;
  quality: "alta" | "media" | "baixa";
  enabled?: boolean;
  snow?: boolean;
}) {
  const budget = useRuntimeSceneBudget();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const cursor = useRef(0);
  const live = useRef(0);
  const sampler = useRef<ReturnType<typeof createPitchContactSampler> | null>(null);
  const fixtureKey = stadiumFixtureKey(sim.home.clubId, sim.away.clubId);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  const texture = useMemo(() => scuffTexture(), []);
  useEffect(() => () => texture?.dispose(), [texture]);

  const qualityCapacity =
    quality === "baixa" ? 0 : quality === "media" ? Math.round(MAX_MARKS * 0.5) : MAX_MARKS;
  const capacity = Math.round(qualityCapacity * (budget.stage >= 6 ? 0.5 : 1));
  const sprintCapacity = capacity;
  const totalCapacity = capacity + sprintCapacity;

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
    value.customProgramCacheKey = () => "pitch-sprint-fade-v6";
    value.onBeforeCompile = (shader) => {
      shader.uniforms["uTime"] = uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uTime; attribute float aSpawnTime; varying float sprintFade;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          sprintFade = aSpawnTime < 0.0 ? 1.0 : clamp(1.0 - (uTime - aSpawnTime) * 0.28, 0.0, 1.0);
          transformed.xy *= sqrt(sprintFade);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float sprintFade;")
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.a *= sprintFade;",
        );
    };
    return value;
  }, [texture, uTime]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  const lastSprintSpawn = useRef(-Infinity);
  const sprintNext = useRef(0);
  const sprintTimer = useRef(0);
  const lastSlideIds = useRef(new Set<string>());
  const lastSimTime = useRef(sim.time);

  useLayoutEffect(() => {
    cursor.current = 0;
    live.current = 0;
    sprintNext.current = 0;
    sprintTimer.current = 0;
    lastSprintSpawn.current = -Infinity;
    lastSlideIds.current.clear();
    const spawnAttr = geometry.getAttribute("aSpawnTime") as THREE.InstancedBufferAttribute;
    (spawnAttr.array as Float32Array).fill(-1);
    spawnAttr.clearUpdateRanges();
    spawnAttr.needsUpdate = true;
    sampler.current = createPitchContactSampler();
    const mesh = meshRef.current;
    if (!mesh || totalCapacity <= 0) return;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor ??= new THREE.InstancedBufferAttribute(
      new Float32Array(totalCapacity * 3),
      3,
    );
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    dummy.position.set(0, -1, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    color.setRGB(1, 1, 1);
    for (let i = 0; i < totalCapacity; i++) {
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, totalCapacity * 16);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.clearUpdateRanges();
    mesh.instanceColor.addUpdateRange(0, totalCapacity * 3);
    mesh.instanceColor.needsUpdate = true;
    mesh.count = 0;
    mesh.visible = false;
    return () => {
      mesh.dispose();
    };
  }, [totalCapacity, enabled, sim, dummy, color, geometry]);

  useFrame(({ clock }, rawDt) => {
    uTime.value = clock.elapsedTime;
    const mesh = meshRef.current;
    if (!enabled || capacity <= 0 || !mesh) return;
    const prevSimTime = lastSimTime.current;
    lastSimTime.current = sim.time;
    const spawn = geometry.getAttribute("aSpawnTime") as THREE.InstancedBufferAttribute;
    if (sim.time < prevSimTime - 0.4 || Math.abs(sim.time - prevSimTime) > 8.0) {
      cursor.current = 0;
      live.current = 0;
      sprintNext.current = 0;
      sprintTimer.current = 0;
      lastSprintSpawn.current = -Infinity;
      lastSlideIds.current.clear();
      sampler.current = createPitchContactSampler();
      (spawn.array as Float32Array).fill(-1);
      spawn.clearUpdateRanges();
      spawn.needsUpdate = true;
      mesh.count = 0;
      mesh.visible = false;
      return;
    }
    const dt = Math.min(rawDt, 0.05);
    let minDirty = totalCapacity;
    let maxDirty = -1;
    let matrixDirty = false;
    let colorDirty = false;
    let spawnDirty = false;
    spawn.clearUpdateRanges();

    const recordDirty = (index: number, hasColor: boolean) => {
      if (index < minDirty) minDirty = index;
      if (index > maxDirty) maxDirty = index;
      matrixDirty = true;
      if (hasColor) colorDirty = true;
    };

    const write = (mark: Mark) => {
      const index = cursor.current % capacity;
      cursor.current = (cursor.current + 1) % capacity;
      live.current = Math.min(capacity, live.current + 1);

      dummy.position.set(mark.x, 0.015 + index * 0.00002, mark.z);
      dummy.rotation.set(-Math.PI / 2, 0, mark.angle);
      dummy.scale.set(mark.length, mark.width, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      color.setRGB(mark.dark, mark.dark * 0.96, mark.dark * 0.9);
      mesh.setColorAt(index, color);
      recordDirty(index, true);
    };

    const contact = sampler.current?.(sim);
    if (contact) {
      const { x, z, vx, vz } = sim.ball;
      const rand = createStadiumCosmeticRng(
        fixtureKey,
        "pitch-scuff",
        contact.kind,
        contact.sequence,
      );

      // finalização: leque de arranhões apontando para onde a bola foi
      if (contact.kind === "shot") {
        if (Number.isFinite(vx) && Number.isFinite(vz)) {
          const angle = Math.atan2(vz, vx);
          for (let i = 0; i < 2; i++) {
            const spread = (i - 0.5) * 0.16;
            write({
              x: x + Math.cos(angle + spread) * (0.3 + i * 0.12),
              z: z + Math.sin(angle + spread) * (0.3 + i * 0.12),
              angle: -(angle + spread),
              length: 0.3 + rand() * 0.35,
              width: 0.1 + rand() * 0.12,
              dark: 0.32 + rand() * 0.16,
            });
          }
        }
      } else {
        for (let i = 0; i < 3; i++) {
          write({
            x: x - 0.26 + rand() * 0.52,
            z: z - 0.26 + rand() * 0.52,
            angle: rand() * Math.PI,
            length: 0.52 + rand() * 0.34,
            width: 0.16 + rand() * 0.1,
            dark: 0.24 + rand() * 0.12,
          });
        }
      }
    }

    // Consolidated player sprint marks & slide-tackle divots share the same InstancedMesh batch.
    for (const p of sim.players) {
      const isSlide = p.action === "slide" || p.action === "tackle";
      const wasSlide = lastSlideIds.current.has(p.id);
      if (isSlide && !wasSlide) {
        lastSlideIds.current.add(p.id);
        const speed = Math.hypot(p.vx, p.vz);
        const slideYaw = speed > 0.2 ? -Math.atan2(p.vz, p.vx) : 0;
        write({
          x: p.x,
          z: p.z,
          angle: slideYaw,
          length: p.action === "slide" ? 1.15 : 0.65,
          width: p.action === "slide" ? 0.34 : 0.22,
          dark: 0.22,
        });
      } else if (!isSlide && wasSlide) {
        lastSlideIds.current.delete(p.id);
      }
    }
    sprintTimer.current += dt;
    if (sprintTimer.current > 0.16) {
      sprintTimer.current = 0;
      for (const p of sim.players) {
        const sp = Math.hypot(p.vx, p.vz);
        if (p.sentOff || sp < (snow ? 2.7 : 4.4)) continue;
        const slot = sprintNext.current % sprintCapacity;
        sprintNext.current = (sprintNext.current + 1) % sprintCapacity;
        const index = capacity + slot;
        const scale = snow ? Math.min(0.78, sp * 0.13) : 0.22 + Math.min(0.36, (sp - 4.4) * 0.13);
        dummy.position.set(p.x, 0.012, p.z);
        dummy.rotation.set(-Math.PI / 2, 0, -Math.atan2(p.vx, p.vz));
        dummy.scale.set(scale * 0.5, scale, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        if (snow) color.setRGB(0.09, 0.18, 0.11);
        else color.setRGB(0.18, 0.34, 0.2);
        mesh.setColorAt(index, color);
        spawn.setX(index, clock.elapsedTime);
        spawn.addUpdateRange(index, 1);
        spawnDirty = true;
        lastSprintSpawn.current = clock.elapsedTime;
        recordDirty(index, true);
      }
    }
    // Only new contacts/spawns upload buffers. Existing marks age entirely on GPU.
    if (spawnDirty) spawn.needsUpdate = true;
    const sprintActive = clock.elapsedTime - lastSprintSpawn.current < 1 / 0.28;
    mesh.count = sprintActive ? totalCapacity : live.current;
    mesh.visible = mesh.count > 0;
    if (matrixDirty && maxDirty >= minDirty) {
      const span = maxDirty - minDirty + 1;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(minDirty * 16, span * 16);
      mesh.instanceMatrix.needsUpdate = true;
      if (colorDirty && mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(minDirty * 3, span * 3);
        mesh.instanceColor.needsUpdate = true;
      }
    }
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
