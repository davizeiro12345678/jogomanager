import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CROWD_MOTION_GLSL } from "@/game/crowd-motion";
import { CROWD_CARD_VARIANTS, injectCrowdCardAtlasUv } from "@/game/crowd-card-variants";
import { supporterGeometry } from "@/game/crowd-geometry";
import { crowdLodMaterial } from "@/game/crowd-lod-material";

import { resolveRuntimeSceneBudget, type RuntimeSceneBudget } from "@/game/runtime-scene-budget";
import { censusRef } from "@/game/scene-census";
import {
  CrowdFallbackBuffers,
  createCrowdVisibilityLayout,
  selectCrowdFallback,
} from "@/game/wasm/crowd-visibility";
import { CrowdWorkerClient } from "@/game/wasm/crowd-worker-client";
import { presentationWorkerCount } from "@/game/device-workload";
import { prepareCrowdSeatUpload } from "@/game/prepare-crowd-seat-upload";
import { acquirePresentationLanes } from "@/game/presentation-lanes";

import type { CrowdReactionState } from "./crowd-reaction-context";
type CrowdData = { positions: THREE.Vector3[]; colors: THREE.Color[]; skins: THREE.Color[] };
type CrowdTile = { indices: number[]; sphere: THREE.Sphere; distance: number };
type CrowdSeatUpload = Readonly<{
  matrices: Float32Array;
  colors: Float32Array;
  skins: Float32Array;
  styles: Float32Array;
}>;

const TILE_SECTORS = 12;
const TILE_RINGS = 3;
const MAX_CROWD_INSTANCES = 5_120;

function copySeatAttribute(
  target: Float32Array,
  values: Float32Array,
  width: number,
  seat: number,
  instance: number,
) {
  const targetOffset = instance * width;
  const sourceOffset = seat * width;
  for (let channel = 0; channel < width; channel += 1)
    target[targetOffset + channel] = values[sourceOffset + channel]!;
}

function copySeatToInstance(
  mesh: THREE.InstancedMesh,
  seat: number,
  instance: number,
  source: CrowdSeatUpload,
) {
  copySeatAttribute(mesh.instanceMatrix.array as Float32Array, source.matrices, 16, seat, instance);
  mesh.instanceColor ??= new THREE.InstancedBufferAttribute(
    new Float32Array(mesh.instanceMatrix.count * 3),
    3,
  ).setUsage(THREE.DynamicDrawUsage);
  copySeatAttribute(mesh.instanceColor.array as Float32Array, source.colors, 3, seat, instance);
  copySeatAttribute(
    (mesh.geometry.getAttribute("crowdSkin") as THREE.InstancedBufferAttribute)
      .array as Float32Array,
    source.skins,
    3,
    seat,
    instance,
  );
  copySeatAttribute(
    (mesh.geometry.getAttribute("crowdStyle") as THREE.InstancedBufferAttribute)
      .array as Float32Array,
    source.styles,
    2,
    seat,
    instance,
  );
}

function crowdCard(atlas: boolean) {
  if (typeof document === "undefined") return new THREE.Texture();
  const variants = atlas ? CROWD_CARD_VARIANTS : 1;
  const tileW = 128;
  const tileH = 256;
  const canvas = document.createElement("canvas");
  canvas.width = tileW * variants;
  canvas.height = tileH;
  const c = canvas.getContext("2d");
  if (!c) return new THREE.Texture();

  // Draw four shaded supporter silhouettes (128x256 per pose) into one cached,
  // alpha-tested GPU texture so distant stands read with depth, collar, hair,
  // trousers, and scarf detail at zero extra draw calls.
  for (let pose = 0; pose < variants; pose++) {
    c.save();
    c.translate(pose * tileW, 0);
    c.scale(2, 2);
    c.lineCap = "round";
    c.lineJoin = "round";

    // Arms with subtle depth shading (slightly darker than chest for volume)
    c.strokeStyle = "#cfcfcf";
    c.lineWidth = 9.5;
    c.beginPath();
    if (pose === 0) {
      c.moveTo(18, 43);
      c.lineTo(10, 77);
      c.moveTo(46, 43);
      c.lineTo(55, 78);
    } else if (pose === 1) {
      c.moveTo(18, 42);
      c.lineTo(10, 64);
      c.moveTo(46, 43);
      c.lineTo(53, 23);
      c.lineTo(46, 8);
    } else if (pose === 2) {
      c.moveTo(18, 43);
      c.lineTo(11, 22);
      c.lineTo(7, 9);
      c.moveTo(46, 43);
      c.lineTo(53, 21);
      c.lineTo(57, 9);
    } else {
      c.moveTo(18, 43);
      c.lineTo(13, 17);
      c.lineTo(10, 8);
      c.moveTo(46, 43);
      c.lineTo(52, 16);
      c.lineTo(54, 8);
    }
    c.stroke();

    // Raised striped supporter scarf in pose 3
    if (pose === 3) {
      c.fillStyle = "#f4f4f4";
      c.fillRect(10, 3, 44, 8);
      c.fillStyle = "#9e9e9e";
      c.fillRect(18, 3, 8, 8);
      c.fillRect(36, 3, 8, 8);
    }

    // Dark trousers / lower-body AO
    const legGrad = c.createLinearGradient(0, 78, 0, 124);
    legGrad.addColorStop(0, "#707478");
    legGrad.addColorStop(1, "#3b3f44");
    c.fillStyle = legGrad;
    c.fillRect(17, 79, 13, 45);
    c.fillRect(34, 79, 13, 45);

    // Sculpted torso with vertical jersey shading and horizontal wrap
    const torsoGrad = c.createLinearGradient(0, 35, 0, 83);
    torsoGrad.addColorStop(0, "#ffffff");
    torsoGrad.addColorStop(0.55, "#e8e8e8");
    torsoGrad.addColorStop(1, "#b4b4b4");
    c.fillStyle = torsoGrad;
    c.beginPath();
    c.moveTo(18, 36);
    c.lineTo(46, 36);
    c.lineTo(pose === 3 ? 50 : 52, 81);
    c.lineTo(pose === 1 ? 14 : 12, 81);
    c.closePath();
    c.fill();

    // Subtle lateral fold shadows & shoulder highlight for non-flat cylindrical torso
    c.fillStyle = "rgba(0,0,0,0.16)";
    c.fillRect(14, 42, 6, 38);
    c.fillRect(44, 42, 6, 38);
    c.fillStyle = "rgba(0,0,0,0.24)";
    c.fillRect(25, 36, 14, 4);

    // Neck & softly shadowed head + darker hair crown
    c.fillStyle = "#c8c8c8";
    c.fillRect(28, 29, 8, 11);
    const headGrad = c.createRadialGradient(30, 18, 2, 32, 21, 14);
    headGrad.addColorStop(0, "#fafafa");
    headGrad.addColorStop(0.75, "#d8d8d8");
    headGrad.addColorStop(1, "#a6a6a6");
    c.fillStyle = headGrad;
    c.beginPath();
    c.ellipse(32, pose === 3 ? 22 : 20, pose === 2 ? 10 : 11, 13.5, 0, 0, Math.PI * 2);
    c.fill();

    // Hair crown silhouette
    c.fillStyle = "#484848";
    c.beginPath();
    c.ellipse(32, pose === 3 ? 16 : 14, pose === 2 ? 10.2 : 11.2, 7.5, 0, Math.PI, Math.PI * 2);
    c.fill();
    c.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

function tileIndex(position: THREE.Vector3) {
  const angle = Math.atan2(position.z, position.x);
  const sector = Math.min(
    TILE_SECTORS - 1,
    Math.max(0, Math.floor(((angle + Math.PI) / (Math.PI * 2)) * TILE_SECTORS)),
  );
  const ring = Math.min(TILE_RINGS - 1, Math.max(0, Math.floor((position.y - 2.4) / 6.2)));
  return ring * TILE_SECTORS + sector;
}

function buildTiles(positions: THREE.Vector3[]): CrowdTile[] {
  const buckets = Array.from({ length: TILE_SECTORS * TILE_RINGS }, () => [] as number[]);
  positions.forEach((position, index) => buckets[tileIndex(position)]!.push(index));
  return buckets
    .filter((indices) => indices.length > 0)
    .map((indices) => {
      const center = new THREE.Vector3();
      indices.forEach((index) => center.add(positions[index]!));
      center.multiplyScalar(1 / indices.length);
      let radius = 1;
      indices.forEach((index) => {
        radius = Math.max(radius, center.distanceTo(positions[index]!));
      });
      return { indices, sphere: new THREE.Sphere(center, radius + 1.8), distance: 0 };
    });
}

/**
 * The former LOD pass walked every spectator, rewrote all matrices and rebuilt
 * each bounding sphere four times per second. Seats are now spatial tiles: the
 * camera selects bounded stands, and fixed instance pools only receive visible
 * sectors that a viewer can actually read.
 */
export function CrowdLod({
  crowd,
  pulse,
  budget,
  supporters,
  webgl2 = true,
}: {
  crowd: CrowdData;
  pulse: React.MutableRefObject<number>;
  budget: Pick<
    RuntimeSceneBudget,
    "crowdInstances" | "crowdVisibleTiles" | "crowdUpdateSeconds" | "stage" | "tier"
  >;
  supporters?: import("@/game/career-world-types").SupporterMatchday | undefined;
  /** Native WebGPU keeps the same instance pools, without GLSL-only motion hooks. */
  webgl2?: boolean;
}) {
  const capacity = Math.min(
    MAX_CROWD_INSTANCES,
    resolveRuntimeSceneBudget(budget.tier).crowdInstances,
  );
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const meshRefs = useMemo(
    () =>
      [0, 1, 2].map((tier) => (mesh: THREE.InstancedMesh | null) => {
        const previous = refs.current[tier];
        if (previous && previous !== mesh) previous.dispose();
        refs.current[tier] = mesh;
        mesh?.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      }),
    [],
  );
  const tiles = useMemo(() => buildTiles(crowd.positions), [crowd.positions]);
  const layout = useMemo(
    () =>
      createCrowdVisibilityLayout(
        crowd.positions,
        tiles.map((tile) => ({
          indices: tile.indices,
          center: tile.sphere.center,
          radius: tile.sphere.radius,
        })),
      ),
    [crowd.positions, tiles],
  );
  const worker = useRef<CrowdWorkerClient | null>(null);
  const fallbackBuffers = useMemo(() => new CrowdFallbackBuffers(layout), [layout]);
  const hasSelection = useRef(false);
  const [seatState, setSeatState] = useState<{ crowd: CrowdData; buffers: CrowdSeatUpload } | null>(
    null,
  );
  const seatUpload = seatState?.crowd === crowd ? seatState.buffers : null;
  useEffect(() => {
    const controller = new AbortController();
    setSeatState(null);
    void prepareCrowdSeatUpload(crowd, controller.signal).then((buffers) => {
      if (buffers && !controller.signal.aborted) setSeatState({ crowd, buffers });
    });
    return () => controller.abort();
  }, [crowd]);
  const planes = useMemo(() => new Float64Array(24), []);
  useEffect(() => {
    hasSelection.current = false;
    const controller = new AbortController();
    let release: (() => void) | null = null;
    if (
      seatUpload &&
      typeof Worker !== "undefined" &&
      presentationWorkerCount(navigator.hardwareConcurrency) > 0
    ) {
      void acquirePresentationLanes(1, controller.signal).then((lease) => {
        release = lease;
        if (!lease || controller.signal.aborted) {
          lease?.();
          return;
        }
        try {
          worker.current = new CrowdWorkerClient(layout, lease);
        } catch {
          lease();
          worker.current = null;
        }
      });
    }
    return () => {
      controller.abort();
      worker.current?.dispose();
      worker.current = null;
      release?.();
    };
  }, [layout, seatUpload]);
  const data = useMemo(() => {
    const card = crowdCard(webgl2);
    const uniforms = {
      time: { value: 0 },
      pulse: { value: 0 },
      wave: { value: 0 },
      agitation: { value: 0 },
      night: { value: 0 },
      reactionOrigin: { value: 0 },
    };
    const materials = [0, 1, 2].map((tier) => {
      const legacy =
        typeof location !== "undefined" &&
        location.pathname.endsWith("/graphics-benchmark.html") &&
        new URLSearchParams(location.search).get("crowdLighting") === "legacy";
      const material = crowdLodMaterial(tier, card, legacy);
      if (webgl2) {
        material.customProgramCacheKey = () => `crowd-lod-v7:${tier}:${legacy ? "phys" : "lam"}`;
        material.onBeforeCompile = (shader) => {
          shader.uniforms["crowdTime"] = uniforms.time;
          shader.uniforms["crowdPulse"] = uniforms.pulse;
          shader.uniforms["crowdWave"] = uniforms.wave;
          shader.uniforms["crowdAgitation"] = uniforms.agitation;
          shader.uniforms["crowdNight"] = uniforms.night;
          shader.uniforms["crowdReactionOrigin"] = uniforms.reactionOrigin;
          shader.vertexShader = shader.vertexShader
            .replace(
              "#include <common>",
              "#include <common>\nuniform float crowdTime; uniform float crowdPulse; uniform float crowdWave; uniform float crowdAgitation; uniform float crowdReactionOrigin; attribute vec3 crowdSkin; attribute vec2 crowdStyle; attribute float crowdRegion;\n" +
                CROWD_MOTION_GLSL,
            )
            .replace(
              "#include <beginnormal_vertex>",
              `#include <beginnormal_vertex>\n${tier < 2 ? "objectNormal = crowdArticulate(objectNormal, true);" : ""}`,
            )
            .replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
              float phase = instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 0.37;
              ${
                tier === 2
                  ? `vec3 toCamXZ = vec3(cameraPosition.x - instanceMatrix[3].x, 0.0, cameraPosition.z - instanceMatrix[3].z);
              float toCamLen = length(toCamXZ);
              if (toCamLen > 0.01) {
                vec3 fwdWorld = toCamXZ / toCamLen;
                vec3 rightWorld = vec3(fwdWorld.z, 0.0, -fwdWorld.x);
                vec2 ix = vec2(instanceMatrix[0].x, instanceMatrix[0].z);
                vec2 iz = vec2(instanceMatrix[2].x, instanceMatrix[2].z);
                float rx = dot(rightWorld.xz, ix) / max(dot(ix, ix), 0.0001);
                float rz = dot(rightWorld.xz, iz) / max(dot(iz, iz), 0.0001);
                vec3 localRight = normalize(vec3(rx, 0.0, rz) + vec3(0.0001, 0.0, 0.0));
                transformed = localRight * position.x + vec3(0.0, position.y, 0.0);
              }`
                  : "transformed = crowdArticulate(transformed, false);"
              }
              transformed.y += (crowdStyle.y - 0.5) * 0.21 * max(0.,position.y + 0.62);
              transformed.x += sin(crowdTime * (1.46 + 0.78*crowdStyle.x) + phase) * 0.042 * max(0.0, position.y + 0.6);
              transformed.z += sin(crowdTime * 5.4 + phase) * crowdAgitation * 0.058 * max(0.0, position.y + 0.6);
              float ang = atan(instanceMatrix[3].z, instanceMatrix[3].x);
              float sectorDist = abs(mod(ang - crowdReactionOrigin + 3.14159265, 6.2831853) - 3.14159265);
              float reactionRipple = 0.65 + 0.35 * sin(crowdTime * 5.2 - sectorDist * 2.4);
              transformed.y += abs(sin(crowdTime * (6.0 + crowdStyle.x) + phase)) * crowdPulse * 0.28 * reactionRipple;
              // ola mexicana: corcova que viaja ao redor do anel (uma volta a
              // cada ~28 s); sutil no jogo corrido, erupção quando sai o gol
              float dw = abs(mod(ang - crowdWave + 3.14159265, 6.2831853) - 3.14159265);
              transformed.y += exp(-dw * dw * 5.0) * (0.12 + crowdPulse * 0.72);`,
            );
          if (tier === 2) {
            shader.vertexShader = injectCrowdCardAtlasUv(shader.vertexShader)
              .replace(
                "#include <common>",
                "#include <common>\nvarying vec2 crowdLocalUv; varying float crowdSeatPhase; varying float crowdUpperRim;",
              )
              .replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                crowdLocalUv = uv;
                crowdSeatPhase = instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 0.37;
                crowdUpperRim = smoothstep(10.0, 22.0, instanceMatrix[3].y);`,
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                "#include <common>",
                "#include <common>\nuniform float crowdTime; uniform float crowdNight; varying vec2 crowdLocalUv; varying float crowdSeatPhase; varying float crowdUpperRim;",
              )
              .replace(
                "#include <opaque_fragment>",
                `
                // Sparse, soft smartphone glints within existing alpha-tested cards.
                float phoneSeat = step(0.93, fract(sin(crowdSeatPhase * 31.7) * 43758.5453));
                float phone = 1.0 - smoothstep(0.012, 0.045, length(crowdLocalUv - vec2(0.7, 0.57)));
                float twinkle = pow(max(0.0, sin(crowdTime * 1.3 + crowdSeatPhase)), 12.0);
                outgoingLight += crowdNight * phoneSeat * phone * twinkle * vec3(0.36, 0.48, 0.66);
                float rim = smoothstep(0.88, 0.99, crowdLocalUv.y) * crowdUpperRim;
                outgoingLight += crowdNight * rim * vec3(0.032, 0.05, 0.08);
                #include <opaque_fragment>`,
              );
          }
          if (tier < 2)
            // color_vertex includes the instance tint when available; its vColor
            // is also valid during the first render before setColorAt allocates it.
            shader.vertexShader = shader.vertexShader.replace(
              "#include <color_vertex>",
              `#include <color_vertex>
           if (crowdRegion > 0.5 && crowdRegion < 1.5) vColor.rgb = crowdSkin;
           else if (crowdRegion > 1.5 && crowdRegion < 2.5) vColor.rgb = mix(vec3(0.021, 0.035, 0.049), vec3(0.15, 0.18, 0.22), crowdStyle.x);
           else if (crowdRegion > 2.5 && crowdRegion < 3.5) vColor.rgb = mix(vec3(0.012, 0.009, 0.007), vec3(0.23, 0.12, 0.047), crowdStyle.y);
           else if (crowdRegion > 3.5) {
             vec3 knit = vColor.rgb * mix(0.68, 1.12, crowdStyle.x);
             float bands = step(0.54, fract(position.x * 21.0 + crowdStyle.y * 2.0));
             vColor.rgb = mix(knit, mix(knit, vec3(0.76, 0.72, 0.65), 0.56), bands);
           }
           float seatAo = mix(0.68, 1.0, smoothstep(-0.75, 0.35, position.y));
           float roofAo = mix(1.0, 0.78, smoothstep(10.0, 22.0, instanceMatrix[3].y));
           // Connected patches of shade across rows and a warm edge at the
           // front of the stand. Same world-space tint for cards and meshes.
           vec3 seatWorld = instanceMatrix[3].xyz;
           float bay = dot(seatWorld.xz, vec2(0.153,0.129)) + seatWorld.y * 0.063;
           float canopy = smoothstep(0.22,0.88, sin(bay) * 0.44 + 0.48);
           vec3 daylight = mix(vec3(1.10,1.04,0.945), vec3(0.72,0.80,0.93), canopy);
           vColor.rgb *= seatAo * roofAo * daylight * (0.79 + 0.35 * crowdStyle.x);`,
            );
          else
            shader.vertexShader = shader.vertexShader.replace(
              "#include <color_vertex>",
              `#include <color_vertex>
           if (uv.y > 0.70) {
             vec3 hair = mix(vec3(0.024, 0.014, 0.009), vec3(0.19, 0.095, 0.042), crowdStyle.y);
             vColor.rgb = mix(crowdSkin, hair, step(mix(0.86, 0.93, crowdStyle.x), uv.y));
           }
           else if (uv.y < 0.37) vColor.rgb = vec3(0.028, 0.043, 0.06);
           float seatAo = mix(0.68, 1.0, smoothstep(-0.75, 0.35, position.y));
           float roofAo = mix(1.0, 0.78, smoothstep(10.0, 22.0, instanceMatrix[3].y));
           // Connected patches of shade across rows and a warm edge at the
           // front of the stand. Same world-space tint for cards and meshes.
           vec3 seatWorld = instanceMatrix[3].xyz;
           float bay = dot(seatWorld.xz, vec2(0.153,0.129)) + seatWorld.y * 0.063;
           float canopy = smoothstep(0.22,0.88, sin(bay) * 0.44 + 0.48);
           vec3 daylight = mix(vec3(1.10,1.04,0.945), vec3(0.72,0.80,0.93), canopy);
           vColor.rgb *= seatAo * roofAo * daylight * (0.79 + 0.35 * crowdStyle.x);`,
            );
        };
      }
      return material;
    });
    const geometries = [
      supporterGeometry(true),
      supporterGeometry(false),
      new THREE.PlaneGeometry(0.64, 1.5).translate(0, -0.04, 0),
    ];
    geometries.forEach((geometry, tier) => {
      if (tier === 2) {
        geometry.setAttribute(
          "crowdRegion",
          new THREE.Float32BufferAttribute(
            new Float32Array(geometry.getAttribute("position").count),
            1,
          ),
        );
        geometry.setAttribute(
          "crowdLimb",
          new THREE.Float32BufferAttribute(
            new Float32Array(geometry.getAttribute("position").count * 2),
            2,
          ),
        );
      }
      geometry.setAttribute(
        "crowdSkin",
        new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3),
      );
      geometry.setAttribute(
        "crowdStyle",
        new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2),
      );
    });
    return {
      geometries,
      materials,
      card,
      uniforms,
      projection: new THREE.Matrix4(),
      frustum: new THREE.Frustum(),
      counts: [0, 0, 0],
      slotToSeat: [0, 1, 2].map(() => new Int32Array(capacity).fill(-1)),
      seatToSlot: [0, 1, 2].map(() => new Map<number, number>()),
      desiredTier: new Map<number, number>(),
      dirtySlots: [0, 1, 2].map(() => [] as number[]),
      changed: [false, false, false],
    };
  }, [webgl2, capacity]);
  useEffect(
    () => () => {
      data.geometries.forEach((geometry) => geometry.dispose());
      data.materials.forEach((material) => material.dispose());
      data.card.dispose();
    },
    [data],
  );

  const elapsed = useRef(Number.POSITIVE_INFINITY);
  useEffect(() => {
    // Another match can reuse the same seat numbers with different club colours.
    // Reset the cached uploads while retaining geometry and material pools.
    data.slotToSeat.forEach((seats) => seats.fill(-1));
    data.seatToSlot.forEach((slots) => slots.clear());
    data.counts.fill(0);
    elapsed.current = Number.POSITIVE_INFINITY;
  }, [crowd, data]);
  useFrame(({ camera, clock, size, scene }, dt) => {
    if (!seatUpload) return;
    data.uniforms.time.value = clock.elapsedTime;
    const reaction = scene.userData["crowdReactionState"] as
      { reaction: React.MutableRefObject<CrowdReactionState>; night: boolean } | undefined;
    const mood = reaction?.reaction.current;
    const intensity = mood?.intensity ?? 0;
    const surge =
      mood?.mood === "erupt" ? 1 : mood?.mood === "chance" ? 0.8 : mood?.mood === "buzz" ? 0.18 : 0;
    data.uniforms.night.value = reaction?.night ? 1 : 0;
    data.uniforms.reactionOrigin.value = mood?.side === "away" ? Math.PI : 0;
    data.uniforms.pulse.value = Math.max(pulse.current, intensity * surge);
    data.uniforms.agitation.value =
      supporters?.climate === "protesto"
        ? supporters.intensity
        : supporters?.climate === "cobrança"
          ? supporters.intensity * 0.4
          : 0;
    data.uniforms.agitation.value = Math.max(
      data.uniforms.agitation.value,
      intensity * (mood?.mood === "protest" ? 1 : mood?.mood === "chance" ? 0.55 : 0.22),
    );
    data.uniforms.wave.value = (clock.elapsedTime * 0.22) % (Math.PI * 2);
    elapsed.current += dt;
    if (elapsed.current < budget.crowdUpdateSeconds) return;
    elapsed.current = 0;

    const changed = data.changed;
    changed.fill(false);
    data.desiredTier.clear();
    data.dirtySlots.forEach((slots) => {
      slots.length = 0;
    });
    if (budget.crowdInstances > 0) {
      camera.updateMatrixWorld();
      data.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      data.frustum.setFromProjectionMatrix(data.projection);
      // Keep facial geometry for supporters large enough to read on screen.
      // Distance alone kept hundreds of 10–20 px spectators in a mesh LOD.
      const projectedScale = size.height * Math.abs(camera.projectionMatrix.elements[5]!) * 0.675;
      const perspective = camera instanceof THREE.PerspectiveCamera;
      const detailedPixels = budget.stage >= 5 ? 78 : 68;
      const meshPixels = budget.stage >= 5 ? 46 : 38;

      data.frustum.planes.forEach((plane, index) => {
        const offset = index * 4;
        planes[offset] = plane.normal.x;
        planes[offset + 1] = plane.normal.y;
        planes[offset + 2] = plane.normal.z;
        planes[offset + 3] = plane.constant;
      });
      const input = {
        layout,
        frustumPlanes: planes,
        camera: camera.position,
        projectedScale,
        perspective,
        maxTiles: budget.crowdVisibleTiles,
        maxInstances: Math.min(capacity, budget.crowdInstances),
        detailedPixels,
        meshPixels,
      };
      const client = worker.current;
      let selected = client?.select(input);
      // Retain the visible pool while the worker computes a new camera snapshot.
      // Only the first frame or a failed worker uses the synchronous fallback.
      if (!selected && client && !client.failed && hasSelection.current) return;
      selected ??= selectCrowdFallback(input, fallbackBuffers);
      hasSelection.current = true;
      let detailed = 0;
      for (let offset = 0; offset < selected.indices.length; offset += 1) {
        const index = selected.indices[offset]!;
        let tier: number = selected.tiers[offset]!;
        if (tier === 0 && detailed++ >= 384) tier = 1;
        data.desiredTier.set(index, tier);
      }
    }
    // Persistent dense slots: removing one seat copies only the last live slot.
    // All retained seats keep their GPU address regardless of selection order.
    refs.current.forEach((mesh, tier) => {
      if (!mesh) return;
      const slots = data.seatToSlot[tier]!;
      const seats = data.slotToSeat[tier]!;
      const dirty = data.dirtySlots[tier]!;
      for (let slot = 0; slot < data.counts[tier]!;) {
        const seat = seats[slot]!;
        if (data.desiredTier.get(seat) === tier) {
          slot++;
          continue;
        }
        slots.delete(seat);
        while (data.counts[tier]! - 1 > slot) {
          const tail = seats[data.counts[tier]! - 1]!;
          if (data.desiredTier.get(tail) === tier) break;
          slots.delete(tail);
          seats[data.counts[tier]! - 1] = -1;
          data.counts[tier]!--;
        }
        const last = --data.counts[tier]!;
        if (slot !== last) {
          const moved = seats[last]!;
          seats[slot] = moved;
          slots.set(moved, slot);
          copySeatToInstance(mesh, moved, slot, seatUpload);
          dirty.push(slot);
        }
        seats[last] = -1;
      }
      for (const [seat, desiredTier] of data.desiredTier) {
        if (desiredTier !== tier || slots.has(seat) || data.counts[tier]! >= capacity) continue;
        const slot = data.counts[tier]!++;
        seats[slot] = seat;
        slots.set(seat, slot);
        copySeatToInstance(mesh, seat, slot, seatUpload);
        dirty.push(slot);
      }
      changed[tier] = dirty.length > 0;
    });
    refs.current.forEach((mesh, tier) => {
      if (!mesh) return;
      mesh.count = data.counts[tier]!;
      // Typed GPU attributes only upload when a different seat occupies an
      // instance slot. No temporary selection strings are created per tick.
      if (changed[tier]) {
        const skinAttr = mesh.geometry.getAttribute("crowdSkin") as THREE.InstancedBufferAttribute;
        const styleAttr = mesh.geometry.getAttribute(
          "crowdStyle",
        ) as THREE.InstancedBufferAttribute;
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceColor?.clearUpdateRanges();
        skinAttr.clearUpdateRanges();
        styleAttr.clearUpdateRanges();
        const activeCount = data.counts[tier]!;
        for (const slot of data.dirtySlots[tier]!) {
          if (slot >= activeCount) continue;
          mesh.instanceMatrix.addUpdateRange(slot * 16, 16);
          mesh.instanceColor?.addUpdateRange(slot * 3, 3);
          skinAttr.addUpdateRange(slot * 3, 3);
          styleAttr.addUpdateRange(slot * 2, 2);
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        skinAttr.needsUpdate = true;
        styleAttr.needsUpdate = true;
      }
      // Fixed pools intentionally skip computeBoundingSphere(), which was a
      // periodic CPU spike in the original global crowd pass.
      mesh.frustumCulled = false;
    });
  });

  return (
    <group dispose={null} ref={censusRef("crowd")}>
      {data.geometries.map((geometry, tier) => (
        <instancedMesh
          key={tier}
          ref={meshRefs[tier]!}
          args={[geometry, data.materials[tier], capacity]}
          count={0}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
