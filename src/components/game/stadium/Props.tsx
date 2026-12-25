import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { StaticBatch } from "./StaticBatch";
import { RigidActorBatch } from "./RigidActorBatch";
import { useDisposable } from "../useDisposable";
import * as THREE from "three";
import { censusRef } from "@/game/scene-census";
import { FIELD_X, FIELD_Z, type SimView } from "@/game/sim";
import { pressBox, roofCanopyBoxes } from "@/game/stadium-bowl-layout";
import { metalAlbedo, metalRoughness, grilleTexture } from "./textures/metal";
import { lightGlowTexture } from "./textures/light-glow";

/**
 * Adereços do estádio: o que dá escala e "vida" à arena e que o jogador
 * reconhece de uma transmissão — banco de reservas coberto, túnel iluminado,
 * grades de setor, escadas, câmeras de TV, cabines de imprensa e portões.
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

/* ------------------------------------------------------------- reservas */

/** Cushions end 0.82 m up, where `BenchLife` sits its substitutes. */
const DUGOUT_SEATS = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((seat) => seat * 1.15);
const DUGOUT_FRAME: readonly Box[] = [
  [0, 0.25, 0, 11.4, 0.5, 2.4],
  ...DUGOUT_SEATS.flatMap((x): Box[] => [
    [x, 0.75, -0.4, 0.74, 0.14, 0.7],
    [x, 1.15, -0.72, 0.74, 0.8, 0.12],
  ]),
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

function Dugout({ x, color }: { x: number; color: string }) {
  const metal = useMetal("#9aa2aa", 2);
  return (
    <group position={[x, 0, -(FIELD_Z + 3.5)]}>
      <Boxes list={DUGOUT_FRAME} color={DARK} cast />
      <Boxes list={DUGOUT_COLOR} color={color} cast />
      <Boxes list={[[-6.65, 0.88, 0.35, 0.86, 0.1, 0.78]]} color="#e6e8e4" roughness={0.7} cast />
      <Boxes list={[[0, 1.65, -1.2, 11.4, 2.3, 0.04]]} color={BLACK} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          position={[6.2 + (i % 3) * 0.44, 0.42 + Math.floor(i / 3) * 0.36, 0.2]}
          castShadow
          receiveShadow
        >
          <sphereGeometry args={[0.12, 8, 6]} />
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

/* ------------------------------------------------------ grades e escadas */

function SectorGrilles({ rings }: { rings: number }) {
  const tex = useMemo(() => grilleTexture(), []);
  const mat = useDisposable(() => {
    const m = new THREE.MeshStandardMaterial({
      color: "#b9c2cb",
      roughness: 0.5,
      metalness: 0.6,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    if (tex) {
      const t = tex.clone();
      t.needsUpdate = true;
      t.repeat.set(8, 1);
      m.map = t;
      m.alphaMap = t;
    }
    return { material: m, texture: m.map };
  }, [tex]).material;

  const height = 2.0 + rings * 1.45;
  return (
    <group>
      {/* grade baixa separando o campo da primeira fila */}
      {[-1, 1].map((z) => (
        <mesh key={`z${z}`} position={[0, 1.1, z * (FIELD_Z + 7.6)]} material={mat}>
          <planeGeometry args={[FIELD_X * 2 + 24, 2.2]} />
        </mesh>
      ))}
      {[-1, 1].map((x) => (
        <mesh
          key={`x${x}`}
          position={[x * (FIELD_X + 9.6), 1.1, 0]}
          rotation={[0, Math.PI / 2, 0]}
          material={mat}
        >
          <planeGeometry args={[FIELD_Z * 2 + 20, 2.2]} />
        </mesh>
      ))}
      {/* corredores: faixas de escada subindo os anéis, a cada setor */}
      {[-1, 1].map((z) =>
        [-3, -1.5, 0, 1.5, 3].map((k) => (
          <mesh
            key={`s${z}${k}`}
            position={[k * 18, height / 2 + 1, z * (FIELD_Z + 8.5 + (rings * 1.5) / 2)]}
            rotation={[z > 0 ? -0.76 : 0.76, 0, 0]}
          >
            <boxGeometry args={[1.6, 0.16, Math.max(4, rings * 2.1)]} />
            <meshStandardMaterial color="#8d949b" roughness={0.85} />
          </mesh>
        )),
      )}
    </group>
  );
}

/* --------------------------------------------------------- câmeras de TV */

function TvCameras({ sim }: { sim: SimView }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const spots = useMemo(
    () =>
      [
        [-32, FIELD_Z + 10.5],
        [0, FIELD_Z + 11.5],
        [32, FIELD_Z + 10.5],
        [-(FIELD_X + 12), 0],
        [FIELD_X + 12, 0],
      ] as const,
    [],
  );
  useFrame(() => {
    // A cena recebe o mesmo SimView durante a partida; a pose visual é
    // atualizada por snapshot. Consultá-la por frame evita que as câmeras
    // estáticas fiquem presas em uma referência antiga ao trocar de fallback.
    const ball = sim.visualBall ?? sim.ball;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const s = spots[i]!;
      g.rotation.y = Math.atan2(ball.x - s[0], ball.z - s[1]) + Math.PI;
    });
  }, -20);
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s[0], 0, s[1]]}>
          {/* tripé */}
          {[0, 2.1, 4.2].map((a) => (
            <mesh
              key={a}
              position={[Math.sin(a) * 0.4, 0.8, Math.cos(a) * 0.4]}
              rotation={[Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25]}
            >
              <cylinderGeometry args={[0.045, 0.045, 1.7, 6]} />
              <meshStandardMaterial color="#20262c" roughness={0.8} />
            </mesh>
          ))}
          <group
            ref={(el) => {
              refs.current[i] = el;
            }}
            position={[0, 1.75, 0]}
          >
            <Boxes list={[[0, 0, 0, 0.5, 0.42, 1.1]]} color={BLACK} roughness={0.7} />
            <Boxes list={[[0, 0.3, -0.2, 0.28, 0.2, 0.28]]} color="#e6eef6" roughness={0.7} />
            <mesh position={[0, 0.02, 0.72]}>
              <cylinderGeometry args={[0.16, 0.19, 0.5, 12]} />
              <meshStandardMaterial color="#0b0e11" roughness={0.4} metalness={0.5} />
            </mesh>
          </group>
          {/* operador */}
          <mesh position={[0, 0.9, -0.75]}>
            <capsuleGeometry args={[0.24, 0.8, 3, 8]} />
            <meshStandardMaterial color="#1d2b3a" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.62, -0.75]}>
            <sphereGeometry args={[0.17, 10, 8]} />
            <meshStandardMaterial color="#d7a377" roughness={0.75} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* -------------------------------------------------- imprensa e camarotes */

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
  const glass = useDisposable(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#33454f",
        roughness: 0.1,
        transparent: true,
        opacity: 0.35,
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
              emissiveIntensity={lit ? 0.32 : 1}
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

/* ------------------------------------------------------ portões e placas */

function Gates({ rings, color }: { rings: number; color: string }) {
  const spots = [-48, -24, 0, 24, 48].flatMap((x) =>
    [-1, 1].map((z) => [x, z * (FIELD_Z + 10 + rings * 1.5)] as const),
  );
  return (
    <>
      <Boxes list={spots.map(([x, z]): Box => [x, 2.1, z, 5.4, 4.2, 0.5])} color={DARK} />
      <Boxes
        list={spots.map(([x, z]): Box => [x, 4.7, z + 0.3, 5.6, 0.9, 0.2])}
        color={color}
        emissive={color}
        emissiveIntensity={0.28}
        roughness={0.6}
      />
    </>
  );
}

/** Behind-goal broadcast jibs: immutable, in the dark finishes of the dugouts. */
function BroadcastJibs() {
  return [-1, 1].map((side) => (
    <group key={side} position={[side * (FIELD_X + 10.2), 0, 15.5]}>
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

/** Canopy over the far stand of a ground without a roof all around. */
function RoofCanopy({ rings, color }: { rings: number; color: string }) {
  const metal = useMetal("#737e88", 4);
  const { slab, strip } = roofCanopyBoxes(rings);
  const length = FIELD_X * 2 + 34;

  return (
    <group position={[0, slab.y, -slab.z]}>
      <mesh material={metal}>
        <boxGeometry args={[length, slab.height, slab.depth]} />
      </mesh>
      <mesh position={[0, strip.y - slab.y, slab.z - strip.z]}>
        <boxGeometry args={[length - 2, strip.height, strip.depth]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      {[-1, -0.5, 0, 0.5, 1].map((fraction) => (
        <mesh
          key={fraction}
          position={[fraction * (length - 4), -1.45, 1.7]}
          rotation={[0, 0, -0.18]}
          material={metal}
        >
          <boxGeometry args={[0.16, 2.9, 0.16]} />
        </mesh>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------- conjunto */

export function StadiumProps({
  roof = "total",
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
  roof?: import("@/game/customStyle").RoofKind;
  homeColor: string;
  awayColor: string;
  sim: SimView;
  night?: boolean | undefined;
}) {
  return (
    <group ref={censusRef("props")}>
      {/*
        Props imutáveis em lote único: cada mesh de grade, camarote, portão e
        cobertura era um desenho separado. Com anéis em 11, eram mais de cem
        chamadas só de cenário. O `TvCameras` fica fora porque gira com a bola.
      */}
      <StaticBatch
        immutable
        signature={`props:${roof}:${rings}:${homeColor}:${awayColor}:${quality}:${night}:${modelled}`}
      >
        <Dugout x={-14} color={homeColor} />
        <Dugout x={14} color={awayColor} />
        <Tunnel />
        {quality !== "baixa" && !modelled && <SectorGrilles rings={rings} />}
        {quality !== "baixa" && <BroadcastJibs />}
        {quality === "alta" && <PressBoxes rings={rings} night={night} modelled={modelled} />}
        {quality === "alta" && <Gates rings={rings} color={homeColor} />}
        {quality === "alta" && roof === "parcial" && <RoofCanopy rings={rings} color={homeColor} />}
      </StaticBatch>
      {quality !== "baixa" && (
        <RigidActorBatch signature="tv-cameras">
          <TvCameras sim={sim} />
        </RigidActorBatch>
      )}
    </group>
  );
}
