import { crowdBackdropRing } from "@/game/crowd-backdrop-geometry";
import { acquirePresentationLanes } from "@/game/presentation-lanes";
import {
  CROWD_ATLAS_WIDTH,
  CROWD_ATLAS_HEIGHT,
  paintCrowdAtlas,
  type CrowdAtlasInput,
} from "@/game/crowd-atlas";
import { createStadiumTifoGeometry, stadiumTifoLayout } from "@/game/stadium-tifo-geometry";
import {
  aimStandLight,
  createStandLight,
  standSurface,
  type StandLight,
} from "@/game/stadium-stand-light";
import type { TimeOfDay, Weather } from "@/game/matchday";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { awayCorner } from "@/game/bowl-attendance";
import { bowlHeightAt, bowlSidePoint, type BowlSide } from "@/game/stadium-bowl-layout";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { applyFlagCloth, FLAG_PATTERNS, flagAccent, flagGeometry } from "./crowd-flag-cloth";
import { crowdSceneState } from "./crowd-reaction-context";
import { BANNER_ROWS, bannerSheet, mosaicTexture } from "./textures/tifo";

/** Side of the ground, metres along it, width and row of the sheet. */
type RailBanner = readonly [side: BowlSide, along: number, width: number, row: number];
const BOXED_BANNERS = ([0, 2] as const).flatMap((side) =>
  // Either side of the dugouts, never behind them.
  [-45, -28, 28, 45].map((along, i): RailBanner => [side, along, 16, i + 1]),
);
const BOWL_BANNERS: readonly RailBanner[] = [
  // The narrow one is the board over the players' tunnel.
  [0, 0, 4.4, 0],
  [0, -46, 12, 6],
  [0, -31, 15, 1],
  [0, 31, 15, 3],
  [0, 47, 13, 5],
  [1, -14, 15, 2],
  [1, 13, 13, 7],
  [2, -40, 15, 4],
  [2, -14, 16, 2],
  [2, 15, 14, 0],
  [2, 40, 16, 1],
  [3, -9, 14, 4],
  [3, 14, 16, 0],
];

/** Every cloth of the ground in one mesh, already hanging from its rail. */
function bannerGeometry(modelled: boolean) {
  const parts = (modelled ? BOWL_BANNERS : BOXED_BANNERS).map(([side, along, width, row]) => {
    const board = width < 5;
    const geometry = new THREE.PlaneGeometry(width, board ? 0.55 : 2.1, modelled ? 24 : 12, 1);
    const { x, z, nx, nz } = bowlSidePoint(side, along);
    const offset = board ? -0.3 : -0.15;
    const height = board ? 3.55 : modelled ? 1.76 : 2.75;
    const position = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    const hang = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const across = position.getX(i);
      const up = uv.getY(i);
      // Tied every couple of metres, the upper edge sags in between.
      const sag = board ? 0 : up * 0.09 * Math.abs(Math.sin(uv.getX(i) * 25.1327));
      position.setXYZ(
        i,
        x + nx * offset - nz * across,
        height + position.getY(i) - sag,
        z + nz * offset + nx * across,
      );
      geometry.getAttribute("normal").setXYZ(i, -nx, 0, -nz);
      const free = board ? 0 : 1 - up;
      hang.set([nx * free, along + across, nz * free], i * 3);
      uv.setY(i, (BANNER_ROWS - 1 - row + up) / BANNER_ROWS);
    }
    geometry.setAttribute("bannerHang", new THREE.BufferAttribute(hang, 3));
    return geometry;
  });
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

/**
 * Faixas de torcida organizada e mosaico de cartolinas dos setores atrás
 * dos gols — o que se vê primeiro numa panorâmica de transmissão.
 */
export function Banners({
  name,
  short,
  color,
  alt,
  rings,
  modelled = false,
}: {
  name: string;
  color: string;
  alt: string;
  rings: number;
  /** The modelled bowl hangs them on its front wall and holds its own mosaic. */
  modelled?: boolean;
  /** Letters of the card mosaic. */
  short: string;
}) {
  const windTime = useMemo(() => ({ value: 0 }), []);
  const cloths = useMemo(() => {
    const map = bannerSheet(name, color, alt);
    if (!map) return null;
    // Cotton painted by hand: never as bright as a screen or a new shirt.
    const material = new THREE.MeshLambertMaterial({
      map,
      color: "#b9b4aa",
      side: THREE.DoubleSide,
    });
    material.customProgramCacheKey = () => "rail-banner-wind-v8";
    material.onBeforeCompile = (shader) => {
      shader.uniforms["bannerTime"] = windTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float bannerTime;\nattribute vec3 bannerHang;",
        )
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
// Tied to the rail along the top; the hem swings slowly, being heavy.
float bannerA = bannerTime * 1.1 + bannerHang.y * 0.9;
float bannerB = bannerTime * 1.7 - bannerHang.y * 2.1;
objectNormal.xz += vec2(-bannerHang.z, bannerHang.x) * (0.12 * cos(bannerA) + 0.2 * cos(bannerB));`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
transformed.xz += bannerHang.xz * (0.06 * sin(bannerA) + 0.03 * sin(bannerB));`,
        );
    };
    return material;
  }, [name, color, alt, windTime]);
  useEffect(
    () => () => {
      cloths?.map?.dispose();
      cloths?.dispose();
    },
    [cloths],
  );
  useFrame(({ clock }) => {
    windTime.value = clock.elapsedTime;
  });
  const rail = useMemo(() => bannerGeometry(modelled), [modelled]);
  useEffect(() => () => rail.dispose(), [rail]);
  const mosaic = useMemo(
    () => (modelled ? null : mosaicTexture(short, color, alt)),
    [short, color, alt, modelled],
  );
  const tifo = useMemo(() => stadiumTifoLayout(rings, FIELD_X, FIELD_Z), [rings]);
  const tifoGeometry = useMemo(() => createStadiumTifoGeometry(tifo), [tifo]);
  useEffect(() => () => tifoGeometry.dispose(), [tifoGeometry]);

  return (
    <group>
      {/* faixas presas na grade da primeira fila: uma malha só */}
      {cloths ? <mesh geometry={rail} material={cloths} /> : null}
      {/* mosaico atrás de cada gol, ocupando a altura do anel */}
      {mosaic
        ? [-1, 1].map((x) => (
            <mesh
              key={`m${x}`}
              geometry={tifoGeometry}
              position={[x * tifo.centerX, tifo.centerY, 0]}
              rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
            >
              {/* Matt paper: the shine of the standard material cost a shared chip 0.15 ms. */}
              <meshLambertMaterial
                map={mosaic}
                transparent
                alphaTest={0.28}
                opacity={0.92}
                // The printed crowd is drawn later: without depth its rows came
                // back over the letters they stand behind.
                side={THREE.DoubleSide}
                forceSinglePass
              />
            </mesh>
          ))
        : null}
    </group>
  );
}

/**
 * Massa de torcida para planos abertos. As arquibancadas continuam com degraus
 * físicos e espectadores próximos 3D; esta camada resolve o detalhe que o
 * olho lê à distância em só quatro superfícies, sem milhares de meshes.
 */
function crowdBackdropTexture(detail: 1 | 2) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = CROWD_ATLAS_WIDTH * detail;
  canvas.height = CROWD_ATLAS_HEIGHT * detail;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  // Open runs of seats and a few irregular aisles, with no repeated panels.
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

export function CrowdBackdrop({
  fine = false,
  homeColor,
  awayColor,
  rings,
  occupancy = 1,
  night = false,
  light,
}: {
  light?: StandLight | undefined;
  homeColor: string;
  awayColor: string;
  rings: number;
  fine?: boolean;
  occupancy?: number;
  night?: boolean;
}) {
  // Only the top tier stands close enough to the stands to resolve the extra texels.
  const detail = fine ? 2 : 1;
  const texture = useMemo(() => crowdBackdropTexture(detail), [detail]);
  const geometry = useMemo(() => crowdBackdropRing(rings), [rings]);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => () => texture?.dispose(), [texture]);
  useEffect(() => {
    if (!texture) return;
    const canvas = texture.image as HTMLCanvasElement;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const input: CrowdAtlasInput = { homeColor, awayColor, occupancy, detail };
    const abort = new AbortController();
    let worker: Worker | undefined;
    let release: (() => void) | null = null;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let frame: number | undefined;
    const stopWorker = () => {
      clearTimeout(timeout);
      if (worker) {
        worker.onmessage = null;
        worker.onerror = null;
        worker.onmessageerror = null;
        worker.terminate();
        worker = undefined;
      }
      release?.();
      release = null;
    };
    const ready = () => {
      texture.needsUpdate = true;
      invalidate();
    };
    const fallback = () => {
      stopWorker();
      if (abort.signal.aborted || frame !== undefined) return;
      // On older browsers, let the first scene paint before the optional atlas.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          frame = undefined;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          paintCrowdAtlas(ctx, input);
          ready();
        });
      });
    };
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") {
      fallback();
    } else {
      void acquirePresentationLanes(1, abort.signal).then((lane) => {
        if (abort.signal.aborted) {
          lane?.();
          return;
        }
        release = lane;
        if (!lane) {
          fallback();
          return;
        }
        try {
          worker = new Worker(new URL("../../../game/crowd-atlas.worker.ts", import.meta.url), {
            type: "module",
          });
          worker.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => {
            if (!data) {
              fallback();
              return;
            }
            try {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(data, 0, 0);
              ready();
            } catch {
              fallback();
            } finally {
              data.close();
              stopWorker();
            }
          };
          worker.onerror = fallback;
          worker.onmessageerror = fallback;
          timeout = setTimeout(fallback, 5000);
          worker.postMessage(input);
        } catch {
          fallback();
        }
      });
    }
    return () => {
      abort.abort();
      stopWorker();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [awayColor, detail, homeColor, invalidate, occupancy, texture]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const material = useMemo(() => {
    const value = new THREE.MeshLambertMaterial({
      map: texture,
      color: night && !light ? "#788ba4" : "#f0f2f4",
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    return light ? standSurface(value, light) : value;
  }, [texture, night, light]);
  useEffect(() => () => material.dispose(), [material]);
  if (!texture) return null;
  return (
    <group renderOrder={1}>
      <mesh geometry={geometry} material={material} dispose={null} />
    </group>
  );
}

/**
 * Bandeirões da torcida: pano com dobras e desenho nas duas cores do clube,
 * espalhados pelas arquibancadas em uma única chamada de desenho.
 */
export function CrowdFlags({
  sim,
  color,
  alt,
  rings,
  count,
  webgl2,
  modelled = false,
  covered,
  time,
  weather,
  wet,
}: {
  /** A roof runs around the whole ground. */
  covered: boolean;
  time: TimeOfDay;
  weather?: Weather | undefined;
  wet?: number | undefined;
  /** Follow the two tiers of the modelled bowl. */
  modelled?: boolean;
  color: string;
  alt: string;
  rings: number;
  count: number;
  sim: SimView;
  webgl2: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const uTime = useRef({ value: 0 });
  const uWind = useRef({ value: 0.3 });
  const uCheer = useRef({ value: new THREE.Vector2() });
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const flags = useMemo(() => {
    const out: { pos: [number, number, number]; rot: number; c: string; s: number }[] = [];
    // Half of the end the card mosaic takes: one block of the bowl, or the
    // wide sheet of the boxed stands.
    const mosaic = modelled ? 0.15 : 0.28;
    for (let i = 0; i < count; i++) {
      const visitor = i % 6 === 5;
      const behind = !visitor && i % 2 === 0;
      const high = !visitor && i % 4 >= 2;
      const ring = 1 + ((i * 3) % Math.max(1, rings - 1));
      let t = ((i * 37) % 100) / 100;
      // Each side waves its own flag in its own part of the ground.
      if (visitor) t *= 0.22;
      else {
        // Nobody waves one in front of the letters of the mosaic, which the
        // boxed stands hold up at both ends.
        if (!behind && (high || !modelled))
          t = 0.5 + Math.sign(t - 0.5) * mosaic + (t - 0.5) * (1 - 2 * mosaic);
        if (awayCorner(behind ? 0 : 3, t)) t = 1 - t;
      }
      // Boxed rows share one slope; the balcony of the modelled bowl sits higher.
      const y = modelled ? bowlHeightAt(rings, ring * 1.5) + 1.9 : 3.4 + ring * 1.45;
      const side = high ? 1 : -1;
      out.push({
        pos: behind
          ? [-FIELD_X - 8 + t * (FIELD_X * 2 + 16), y, side * (FIELD_Z + 7 + ring * 1.5)]
          : [side * (FIELD_X + 10 + ring * 1.5), y, -FIELD_Z - 6 + t * (FIELD_Z * 2 + 12)],
        rot: behind ? (high ? Math.PI : 0) : (-side * Math.PI) / 2,
        c: visitor ? alt : color,
        s: 0.8 + (i % 4) * 0.32,
      });
    }
    return out;
  }, [count, rings, color, alt, modelled]);

  const homeAccent = sim.home.secondary;
  const awayAccent = sim.away.secondary;
  const geometry = useMemo(() => {
    const plane = flagGeometry();
    const accents = new Float32Array(Math.max(1, flags.length) * 3);
    const patterns = new Float32Array(Math.max(1, flags.length));
    flags.forEach((flag, index) => {
      flagAccent(flag.c, flag.c === color ? homeAccent : awayAccent).toArray(accents, index * 3);
      patterns[index] = (index * 7) % FLAG_PATTERNS;
    });
    plane.setAttribute("flagAccent", new THREE.InstancedBufferAttribute(accents, 3));
    plane.setAttribute("flagPattern", new THREE.InstancedBufferAttribute(patterns, 1));
    return plane;
  }, [flags, color, homeAccent, awayAccent]);
  // In the shade of the same roof as the people around them.
  const light = useMemo(() => createStandLight(), []);
  useMemo(
    () => aimStandLight(light, rings, covered, time, weather, wet, modelled),
    [light, rings, covered, time, weather, wet, modelled],
  );
  const material = useMemo(() => {
    const value = new THREE.MeshLambertMaterial({
      side: THREE.DoubleSide,
      // Flags are tinted per instance. Without a colour attribute on the plane,
      // vertexColors multiplied every flag in the stands by black.
      vertexColors: false,
    });
    if (!webgl2) return value;
    const lit = standSurface(value, light).onBeforeCompile;
    value.customProgramCacheKey = () => "crowd-flags-v5";
    value.onBeforeCompile = (shader, renderer) => {
      lit(shader, renderer);
      applyFlagCloth(shader, {
        time: uTime.current,
        wind: uWind.current,
        cheer: uCheer.current,
      });
    };
    return value;
  }, [webgl2, light]);
  useEffect(() => {
    const mesh = ref.current;
    return () => {
      mesh?.dispose();
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material, count]);
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const tmpColor = new THREE.Color();
    flags.forEach((flag, index) => {
      dummy.position.set(...flag.pos);
      dummy.rotation.set(0, flag.rot, 0);
      dummy.scale.set(flag.s, flag.s, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, tmpColor.set(flag.c));
    });
    mesh.count = flags.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
  }, [dummy, flags]);

  useFrame(({ clock, scene }, dt) => {
    uTime.current.value = clock.elapsedTime;
    const state = crowdSceneState(scene);
    const mood = state?.reaction.current;
    const cheer = uCheer.current.value;
    const joy = mood && (mood.mood === "erupt" || mood.mood === "chance") ? mood.intensity : 0;
    cheer.x += ((state?.still ? 0 : joy) - cheer.x) * (1 - Math.exp(-dt * 4));
    cheer.y += ((mood?.side === "away" ? 1 : 0) - cheer.y) * (1 - Math.exp(-dt * 25));
    uWind.current.value =
      (0.12 + (sim.wind?.strength01 ?? 0.25) * 1.6) *
      (0.75 + 0.25 * Math.sin(clock.elapsedTime * 0.9));
  });

  if (!count) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, Math.max(1, count)]}
      frustumCulled={false}
    />
  );
}
