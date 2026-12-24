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

/* ------------------------------------------------------------- reservas */

function Dugout({ x, color }: { x: number; color: string }) {
  const metal = useMetal("#9aa2aa", 2);
  const seats = useMemo(() => {
    const out: number[] = [];
    for (let i = -4; i <= 4; i++) out.push(i * 1.15);
    return out;
  }, []);
  return (
    <group position={[x, 0, -(FIELD_Z + 3.5)]}>
      {/* base */}
      <mesh position={[0, 0.25, 0]} receiveShadow>
        <boxGeometry args={[11.4, 0.5, 2.4]} />
        <meshStandardMaterial color="#20262c" roughness={0.95} />
      </mesh>
      {/* assentos individuais na cor do clube */}
      {seats.map((z, i) => (
        <group key={i} position={[z, 0.75, -0.35]}>
          <mesh castShadow>
            <boxGeometry args={[0.9, 0.14, 0.75]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.42, -0.35]}>
            <boxGeometry args={[0.9, 0.8, 0.12]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {/* estrutura + cobertura acrílica */}
      {[-5.6, 5.6].map((sx) => (
        <mesh key={sx} position={[sx, 1.3, 1.05]} material={metal}>
          <cylinderGeometry args={[0.09, 0.09, 2.6, 8]} />
        </mesh>
      ))}
      <mesh position={[0, 2.55, 0.1]} rotation={[-0.1, 0, 0]} castShadow material={metal}>
        <boxGeometry args={[11.6, 0.14, 2.8]} />
      </mesh>
      <mesh position={[0, 1.7, 1.18]}>
        <planeGeometry args={[11.4, 1.9]} />
        <meshStandardMaterial
          color="#8fb6cf"
          transparent
          opacity={0.22}
          roughness={0.08}
          metalness={0}
          side={THREE.DoubleSide}
          forceSinglePass
        />
      </mesh>
      <mesh position={[0, 1.7, -1.18]}>
        <planeGeometry args={[11.4, 2.2]} />
        <meshStandardMaterial color="#151a1f" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      {/* Technical area equipment reuses the base and seat material buckets. */}
      <mesh position={[-6.65, 0.43, 0.35]} receiveShadow>
        <boxGeometry args={[0.8, 0.86, 0.72]} />
        <meshStandardMaterial color={color} roughness={0.95} />
      </mesh>
      <mesh position={[-6.65, 0.88, 0.35]} castShadow>
        <boxGeometry args={[0.86, 0.1, 0.78]} />
        <meshStandardMaterial color="#eeeeea" roughness={0.7} />
      </mesh>
      {[0.28, 0.64].map((y) => (
        <mesh key={y} position={[6.65, y, 0.2]} receiveShadow>
          <boxGeometry args={[1.45, 0.055, 0.42]} />
          <meshStandardMaterial color="#20262c" roughness={0.95} />
        </mesh>
      ))}
      {[6.05, 7.25].map((sx) => (
        <mesh key={sx} position={[sx, 0.4, 0.2]} receiveShadow>
          <boxGeometry args={[0.05, 0.8, 0.42]} />
          <meshStandardMaterial color="#20262c" roughness={0.95} />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={`spare-${i}`}
          position={[6.2 + (i % 3) * 0.44, 0.42 + Math.floor(i / 3) * 0.36, 0.2]}
          castShadow
        >
          <sphereGeometry args={[0.12, 8, 6]} />
          <meshStandardMaterial color="#e6e8e4" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------- túnel */

function Tunnel() {
  const glow = useMemo(() => lightGlowTexture(), []);
  return (
    <group position={[0, 0, -(FIELD_Z + 9.5)]}>
      <group>
        {/* Emissive recessed interior replaces the scene-wide dynamic pointLight. */}
        <mesh position={[0, 1.9, -2]} receiveShadow>
          <boxGeometry args={[7.4, 3.8, 3]} />
          <meshStandardMaterial
            color="#26211c"
            emissive="#ffcf96"
            emissiveIntensity={0.38}
            roughness={0.86}
          />
        </mesh>
        {[-3.08, 3.08].map((x) => (
          <mesh key={x} position={[x, 1.65, 1.5]} receiveShadow>
            <boxGeometry args={[1.24, 3.3, 4]} />
            <meshStandardMaterial
              color="#1c2228"
              emissive="#8a5c30"
              emissiveIntensity={0.14}
              roughness={0.9}
            />
          </mesh>
        ))}
        <mesh position={[0, 3.55, 1.5]} receiveShadow>
          <boxGeometry args={[7.4, 0.5, 4]} />
          <meshStandardMaterial color="#182028" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.035, 1.5]} receiveShadow>
          <boxGeometry args={[4.92, 0.07, 4]} />
          <meshStandardMaterial color="#3b4145" roughness={0.94} />
        </mesh>
        <mesh position={[0, 3.25, 0.75]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.8, 0.22]} />
          <meshBasicMaterial color="#ffdda8" toneMapped={false} />
        </mesh>
        {/* Soft additive floor spill replacing dynamic tunnel pointLight */}
        <mesh position={[0, 0.04, 2.2]} rotation={[-Math.PI / 2, 0, 0]}>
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
            <mesh>
              <boxGeometry args={[0.5, 0.42, 1.1]} />
              <meshStandardMaterial color="#101418" roughness={0.7} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0.02, 0.72]}>
              <cylinderGeometry args={[0.16, 0.19, 0.5, 12]} />
              <meshStandardMaterial color="#0b0e11" roughness={0.4} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.3, -0.2]}>
              <boxGeometry args={[0.28, 0.2, 0.28]} />
              <meshStandardMaterial color="#e6eef6" roughness={0.6} />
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
        color: "#9dc6e0",
        roughness: 0.06,
        metalness: 0.1,
        transparent: true,
        opacity: 0.5,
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
          <mesh>
            <boxGeometry args={[FIELD_X * 1.5, 3, 3.2]} />
            <meshStandardMaterial color="#2b333b" roughness={0.9} />
          </mesh>
          {/* Recessed panels sit between the opaque frame and glass, on the
              side that looks over the pitch. At night
              they merge with the existing warm tunnel interior bucket. */}
          {[-3, -2, -1, 0, 1, 2, 3].map((bay) => (
            <mesh key={bay} position={[bay * 10, 0.35, -z * 1.63]} receiveShadow={night}>
              <boxGeometry args={[8.7, 1.68, 0.035]} />
              <meshStandardMaterial
                color={night ? "#26211c" : "#2b333b"}
                emissive={night ? "#ffcf96" : "#000000"}
                emissiveIntensity={night ? 0.38 : 1}
                roughness={night ? 0.86 : 0.9}
              />
            </mesh>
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
  const out: React.ReactElement[] = [];
  const zEdge = FIELD_Z + 10 + rings * 1.5;
  for (let i = -2; i <= 2; i++) {
    for (const z of [-1, 1]) {
      out.push(
        <group key={`g${i}${z}`} position={[i * 24, 0, z * zEdge]}>
          <mesh position={[0, 2.1, 0]}>
            <boxGeometry args={[5.4, 4.2, 0.5]} />
            <meshStandardMaterial color="#1b2127" roughness={0.95} />
          </mesh>
          <mesh position={[0, 4.7, 0.3]}>
            <boxGeometry args={[5.6, 0.9, 0.2]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={0.28}
              roughness={0.6}
            />
          </mesh>
        </group>,
      );
    }
  }
  return <group>{out}</group>;
}

/** Behind-goal broadcast jibs: immutable geometry in the existing dark base
 * bucket, with no moving actor, new material finish or shadow pass. */
function BroadcastJibs() {
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (FIELD_X + 10.2), 0, 15.5]}>
          {[
            { p: [0, 0.14, 0], s: [1.1, 0.28, 0.9] },
            { p: [0, 0.95, 0], s: [0.16, 1.6, 0.16] },
            { p: [side * 0.9, 1.7, 0], s: [0.65, 0.45, 0.45] },
          ].map((part, i) => (
            <mesh key={i} position={part.p as [number, number, number]} receiveShadow>
              <boxGeometry args={part.s as [number, number, number]} />
              <meshStandardMaterial color="#20262c" roughness={0.95} />
            </mesh>
          ))}
          <group position={[0, 1.7, 0]} rotation={[0, 0, -side * 0.2]}>
            {[-0.1, 0.1].map((z) => (
              <mesh key={z} position={[-side * 1.1, 0, z]} receiveShadow>
                <boxGeometry args={[3.6, 0.08, 0.06]} />
                <meshStandardMaterial color="#20262c" roughness={0.95} />
              </mesh>
            ))}
            <mesh position={[-side * 2.8, -0.16, 0]} receiveShadow>
              <boxGeometry args={[0.46, 0.32, 0.42]} />
              <meshStandardMaterial color="#101418" roughness={0.95} />
            </mesh>
            <mesh position={[-side * 3.05, -0.16, 0]} receiveShadow>
              <boxGeometry args={[0.2, 0.18, 0.2]} />
              <meshStandardMaterial color="#080c10" roughness={0.95} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

function RoofCanopy({ rings, color, partial }: { rings: number; color: string; partial: boolean }) {
  const metal = useMetal("#737e88", 4);
  const { slab, strip } = roofCanopyBoxes(rings);
  const length = FIELD_X * 2 + 34;

  return (
    <group>
      {(partial ? [-1] : [-1, 1]).map((side) => (
        <group key={side} position={[0, slab.y, side * slab.z]}>
          <mesh material={metal} castShadow>
            <boxGeometry args={[length, slab.height, slab.depth]} />
          </mesh>
          <mesh position={[0, strip.y - slab.y, side * (strip.z - slab.z)]}>
            <boxGeometry args={[length - 2, strip.height, strip.depth]} />
            <meshBasicMaterial color={color} toneMapped={false} />
          </mesh>
          {[-1, -0.5, 0, 0.5, 1].map((fraction) => (
            <mesh
              key={fraction}
              position={[fraction * (length - 4), -1.45, -side * 1.7]}
              rotation={[0, 0, side * 0.18]}
              material={metal}
            >
              <boxGeometry args={[0.16, 2.9, 0.16]} />
            </mesh>
          ))}
        </group>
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
        {quality !== "baixa" && <SectorGrilles rings={rings} />}
        {quality !== "baixa" && <BroadcastJibs />}
        {quality === "alta" && <PressBoxes rings={rings} night={night} modelled={modelled} />}
        {quality === "alta" && <Gates rings={rings} color={homeColor} />}
        {quality === "alta" && roof !== "aberto" && (
          <RoofCanopy partial={roof === "parcial"} rings={rings} color={homeColor} />
        )}
      </StaticBatch>
      {quality !== "baixa" && (
        <RigidActorBatch signature="tv-cameras">
          <TvCameras sim={sim} />
        </RigidActorBatch>
      )}
    </group>
  );
}
