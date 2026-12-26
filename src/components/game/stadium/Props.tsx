import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { StaticBatch } from "./StaticBatch";
import { RigidActorBatch } from "./RigidActorBatch";
import { useDisposable } from "../useDisposable";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { censusRef } from "@/game/scene-census";
import { FIELD_X, FIELD_Z, type SimView } from "@/game/sim";
import { shade } from "@/game/player-model";
import { sidelineFigureParts } from "@/game/sideline-figure";
import { bowlLayout, bowlSidePoint, pressBox } from "@/game/stadium-bowl-layout";
import { metalAlbedo, metalRoughness } from "./textures/metal";
import { lightGlowTexture } from "./textures/light-glow";

/**
 * Adereços do estádio: o que dá escala e "vida" à arena e que o jogador
 * reconhece de uma transmissão — banco de reservas coberto, túnel iluminado,
 * câmeras de TV, cabines de imprensa e gruas.
 *
 * Tudo é geometria simples e compartilhada; nada aqui roda por quadro,
 * exceto o leve giro das câmeras de TV acompanhando a bola.
 */

export type PropsQuality = "alta" | "media" | "baixa";

function useMetal(color = "#8d949b", repeat = 3) {
  return useDisposable(() => {
    const map = metalAlbedo();
    const rough = metalRoughness();
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.55,
      metalness: 0.65,
    });
    if (map) {
      const t = map.clone();
      t.needsUpdate = true;
      t.repeat.set(repeat, repeat);
      m.map = t;
    }
    if (rough) {
      const t = rough.clone();
      t.needsUpdate = true;
      t.repeat.set(repeat, repeat);
      m.roughnessMap = t;
    }
    // Clones belong to this material; cached source textures remain shared.
    return { material: m, textures: [m.map, m.roughnessMap] };
  }, [color, repeat]).material;
}

type Box = readonly [x: number, y: number, z: number, w: number, h: number, d: number];

/** Plain boxes of one finish; `StaticBatch` turns equal finishes into one draw. */
function Boxes({
  list,
  cast = false,
  ...finish
}: { list: readonly Box[]; cast?: boolean } & React.JSX.IntrinsicElements["meshStandardMaterial"]) {
  return list.map(([x, y, z, ...size], i) => (
    <mesh key={i} position={[x, y, z]} castShadow={cast} receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial roughness={0.95} {...finish} />
    </mesh>
  ));
}

const DARK = "#20262c";
const BLACK = "#101418";
/** `StaticBatch` only merges glass with an alpha test; this one never cuts a pixel. */
const MERGED_GLASS = { alphaTest: 0.01, depthWrite: false };

/* ------------------------------------------------------------- reservas */

/** Cushions end 0.82 m up, where `BenchLife` sits its substitutes. */
const DUGOUT_SEATS = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((seat) => seat * 1.15);
const DUGOUT_FRAME: readonly Box[] = [
  [0, 0.25, 0, 11.4, 0.5, 2.4],
  ...DUGOUT_SEATS.map((x): Box => [x, 0.75, -0.4, 0.74, 0.14, 0.7]),
  // Rack of spare balls.
  [6.65, 0.28, 0.2, 1.45, 0.055, 0.42],
  [6.65, 0.64, 0.2, 1.45, 0.055, 0.42],
  [6.05, 0.4, 0.2, 0.05, 0.8, 0.42],
  [7.25, 0.4, 0.2, 0.05, 0.8, 0.42],
];
/** Cooler and headrests in club colour. */
const DUGOUT_COLOR: readonly Box[] = [
  [-6.65, 0.43, 0.35, 0.8, 0.86, 0.72],
  ...DUGOUT_SEATS.map((x): Box => [x, 1.67, -0.72, 0.5, 0.26, 0.14]),
];
const DUGOUT_BACKS = DUGOUT_SEATS.map((x): Box => [x, 1.15, -0.72, 0.74, 0.8, 0.12]);

function Dugout({ x, color }: { x: number; color: string }) {
  const metal = useMetal("#9aa2aa", 2);
  return (
    <group position={[x, 0, -(FIELD_Z + 3.5)]}>
      <Boxes list={DUGOUT_FRAME} color={DARK} cast />
      <Boxes list={DUGOUT_COLOR} color={color} cast />
      {/* Darker: nothing shades them on the lighter tiers, where they glowed. */}
      <Boxes list={DUGOUT_BACKS} color={shade(color, -0.45)} cast />
      <Boxes list={[[-6.65, 0.88, 0.35, 0.86, 0.1, 0.78]]} color="#e6e8e4" roughness={0.7} cast />
      {/* Light enough for the seats and the reserves to stand out against it. */}
      <Boxes list={[[0, 1.65, -1.2, 11.4, 2.3, 0.04]]} color="#454d55" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          position={[6.2 + (i % 3) * 0.44, 0.42 + Math.floor(i / 3) * 0.36, 0.2]}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[0.12, 6, 4]} />
          <meshStandardMaterial color="#e6e8e4" roughness={0.7} />
        </mesh>
      ))}
      {/* Open to the pitch; clear acrylic only shelters the two ends. */}
      {[-5.65, 5.65].map((sx) => (
        <group key={sx} position={[sx, 1.55, 0]}>
          <mesh position={[0, -0.25, 1.05]} material={metal}>
            <cylinderGeometry args={[0.09, 0.09, 2.6, 8]} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[2.3, 2]} />
            <meshStandardMaterial
              color="#5d7480"
              transparent
              opacity={0.16}
              {...MERGED_GLASS}
              roughness={0.12}
              envMapIntensity={0.5}
              side={THREE.DoubleSide}
              forceSinglePass
            />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.55, 0.1]} rotation={[-0.1, 0, 0]} castShadow material={metal}>
        <boxGeometry args={[11.6, 0.14, 2.8]} />
      </mesh>
    </group>
  );
}

/* ---------------------------------------------------------------- túnel */

const TUNNEL_WALLS: readonly Box[] = [
  [-3.08, 1.65, 1.5, 1.24, 3.3, 4],
  [3.08, 1.65, 1.5, 1.24, 3.3, 4],
  [0, 0.035, 1.5, 4.92, 0.07, 4],
];
/** Ceiling, and the door of the corridor to the dressing rooms. */
const TUNNEL_DARK: readonly Box[] = [
  [0, 3.55, 1.5, 7.4, 0.5, 4],
  [0, 1.2, -0.46, 2, 2.4, 0.08],
];

function Tunnel() {
  const glow = useMemo(() => lightGlowTexture(), []);
  return (
    <group position={[0, 0, -(FIELD_Z + 9.5)]}>
      <Boxes list={TUNNEL_WALLS} color="#3a4148" />
      <Boxes list={TUNNEL_DARK} color={DARK} />
      {/* A faint glow of its own stands in for a lamp inside the corridor. */}
      <Boxes
        list={[[0, 1.9, -2, 7.4, 3.8, 3]]}
        color="#2b2a28"
        emissive="#ffcf96"
        emissiveIntensity={0.05}
      />
      <mesh position={[0, 3.25, 0.75]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.8, 0.22]} />
        <meshBasicMaterial color="#ffdda8" toneMapped={false} />
      </mesh>
      {/* Soft additive floor spill replacing dynamic tunnel pointLight */}
      <mesh position={[0, 0.08, 2.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 4.4]} />
        <meshBasicMaterial
          map={glow}
          color="#ffd6a2"
          transparent
          opacity={0.18}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/* --------------------------------------------------------- câmeras de TV */

/** The platforms the bowl keeps free of seats: x, z and the turn to the pitch. */
const CAMERA_PLATFORMS = bowlLayout(4)
  .gaps.filter(({ kind }) => kind === "platform")
  .map(({ side, at }) => {
    const { x, z, nx, nz } = bowlSidePoint(side, at);
    return [x + nx * 0.45, z + nz * 0.45, Math.atan2(-nx, -nz)] as const;
  });

function TvCameras({ sim, modelled }: { sim: SimView; modelled: boolean }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const operator = useDisposable(() => {
    const parts = sidelineFigureParts({ h: 1.74, torso: "#1d2b3a", legs: "#171b20" });
    const merged = mergeGeometries(parts)!.rotateY(Math.PI);
    parts.forEach((part) => part.dispose());
    return merged;
  }, []);
  useFrame(() => {
    // A cena recebe o mesmo SimView durante a partida; a pose visual é
    // atualizada por snapshot. Consultá-la por frame evita que as câmeras
    // estáticas fiquem presas em uma referência antiga ao trocar de fallback.
    const ball = sim.visualBall ?? sim.ball;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const [x, z, turn] = CAMERA_PLATFORMS[i]!;
      g.rotation.y = Math.atan2(ball.x - x, ball.z - z) - turn;
    });
  }, -20);
  return CAMERA_PLATFORMS.map(([x, z, turn], i) => (
    <group key={i} position={[x, 2, z]} rotation={[0, turn, 0]}>
      {/* tripé */}
      {[0, 2.1, 4.2].map((a) => (
        <mesh
          key={a}
          position={[Math.sin(a) * 0.4, 0.8, Math.cos(a) * 0.4]}
          rotation={[-Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25]}
          receiveShadow
        >
          <cylinderGeometry args={[0.045, 0.045, 1.7, 6]} />
          <meshStandardMaterial color={DARK} roughness={0.8} />
        </mesh>
      ))}
      <group
        ref={(el) => {
          refs.current[i] = el;
        }}
        position={[0, 1.75, 0]}
      >
        <Boxes list={[[0, 0, 0, 0.36, 0.38, 0.8]]} color={BLACK} roughness={0.7} />
        <Boxes list={[[0, 0.27, -0.2, 0.24, 0.17, 0.24]]} color="#5b646d" roughness={0.7} />
        <mesh position={[0, 0.02, 0.6]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <cylinderGeometry args={[0.17, 0.13, 0.5, 12]} />
          <meshStandardMaterial color="#0b0e11" roughness={0.4} metalness={0.5} />
        </mesh>
      </group>
      {/* The operator stands one row up, with an eye to the finder. */}
      <mesh geometry={operator} position={[0, modelled ? 0.7 : 0, -0.75]} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.9} />
      </mesh>
    </group>
  ));
}

/* -------------------------------------------------- imprensa e camarotes */

/** Seen through a lit window: the lamp above, desks, screens and people at work. */
function pressRoomView() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 44;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const glow = c.createLinearGradient(0, 0, 0, 44);
  glow.addColorStop(0, "#ffffff");
  glow.addColorStop(1, "#4a3a2a");
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 44);
  c.fillStyle = "#7fa9d8";
  for (const x of [25, 52, 91]) c.fillRect(x, 28, 10, 8);
  c.fillStyle = "#0e0b09";
  c.fillRect(0, 36, 128, 8);
  c.fillRect(63, 0, 2, 44);
  for (const [x, y] of [
    [15, 21],
    [42, 25],
    [80, 20],
    [110, 24],
  ] as const) {
    c.beginPath();
    c.arc(x, y, 3.6, 0, 7);
    c.ellipse(x, y + 13, 7.5, 9, 0, 0, 7);
    c.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Centres of the rooms along the stand. */
const PRESS_ROOMS = Array.from({ length: 14 }, (_, room) => (room - 6.5) * 5.2);

function PressBoxes({
  rings,
  night,
  modelled,
}: {
  rings: number;
  night: boolean;
  modelled: boolean;
}) {
  const box = pressBox(rings, modelled);
  const view = useDisposable(() => (night ? pressRoomView() : null), [night]);
  const glass = useDisposable(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#33454f",
        roughness: 0.1,
        transparent: true,
        opacity: 0.35,
        ...MERGED_GLASS,
      }),
    [],
  );
  return (
    <group>
      {[-1, 1].map((z) => (
        <group
          key={z}
          position={[0, box.y, z * box.z]}
          scale={[1, box.height / 3, box.depth / 3.2]}
        >
          <Boxes list={[[0, 0, 0, FIELD_X * 1.5, 3, 3.2]]} color="#2b333b" roughness={0.9} />
          {/* Recessed panels sit between the opaque frame and the glass, on the
              side that looks over the pitch; at night two rooms in three are lit. */}
          {[true, false].map((lit) => (
            <Boxes
              key={`${lit}`}
              list={PRESS_ROOMS.filter((_, room) => (night && room % 3 > 0) === lit).map(
                (x): Box => [x, 0.35, -z * 1.63, 4.6, 1.6, 0.035],
              )}
              color={BLACK}
              emissive={lit ? "#ffcf96" : "#000000"}
              emissiveIntensity={lit ? 0.6 : 1}
              emissiveMap={lit ? view : null}
            />
          ))}
          <mesh
            position={[0, 0.35, -z * 1.68]}
            rotation={[0, z > 0 ? Math.PI : 0, 0]}
            material={glass}
          >
            <planeGeometry args={[FIELD_X * 1.5 - 2, 1.9]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* --------------------------------------------------------------- gruas */

/** Behind-goal broadcast jibs, between the boards and the wall of the stand. */
function BroadcastJibs() {
  return [-1, 1].map((side) => (
    <group key={side} position={[side * (FIELD_X + 7.6), 0, 21.5]}>
      <Boxes
        list={[
          [0, 0.14, 0, 1.1, 0.28, 0.9],
          [0, 0.95, 0, 0.16, 1.6, 0.16],
          [side * 0.9, 1.7, 0, 0.65, 0.45, 0.45],
        ]}
        color={DARK}
      />
      <group position={[0, 1.7, 0]} rotation={[0, 0, -side * 0.2]}>
        <Boxes
          list={[
            [-side * 1.1, 0, -0.1, 3.6, 0.08, 0.06],
            [-side * 1.1, 0, 0.1, 3.6, 0.08, 0.06],
          ]}
          color={DARK}
        />
        <Boxes
          list={[
            [-side * 2.8, -0.16, 0, 0.46, 0.32, 0.42],
            [-side * 3.05, -0.16, 0, 0.2, 0.18, 0.2],
          ]}
          color={BLACK}
        />
      </group>
    </group>
  ));
}

/* ------------------------------------------------------------- conjunto */

export function StadiumProps({
  rings,
  quality,
  homeColor,
  awayColor,
  sim,
  night = false,
  modelled = false,
}: {
  rings: number;
  quality: PropsQuality;
  /** The stands are the modelled bowl, not the boxed terraces. */
  modelled?: boolean;
  homeColor: string;
  awayColor: string;
  sim: SimView;
  night?: boolean | undefined;
}) {
  return (
    <group ref={censusRef("props")}>
      {/*
        Props imutáveis em lote único: cada mesh de banco, túnel, cabine e grua
        era um desenho separado. Com anéis em 11, eram mais de cem chamadas só
        de cenário. O `TvCameras` fica fora porque gira com a bola.
      */}
      <StaticBatch
        immutable
        signature={`props:${rings}:${homeColor}:${awayColor}:${quality}:${night}:${modelled}`}
      >
        <Dugout x={-14} color={homeColor} />
        <Dugout x={14} color={awayColor} />
        <Tunnel />
        {quality !== "baixa" && <BroadcastJibs />}
        {quality === "alta" && <PressBoxes rings={rings} night={night} modelled={modelled} />}
      </StaticBatch>
      {quality !== "baixa" && (
        <RigidActorBatch signature="tv-cameras">
          <TvCameras sim={sim} modelled={modelled} />
        </RigidActorBatch>
      )}
    </group>
  );
}
