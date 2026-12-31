// ============================================================================
//  PrematchCeremony.tsx
//  Cerimônia pré-jogo 3D: 5 beats com corte seco de broadcast (~24s).
//
//    0 — entorno do estádio à noite (ônibus + torcida chegando)
//    1 — saída do túnel (coluna única, mandante e visitante)
//    2 — perfilados para o hino (bandeiras + flashes)
//    3 — mosaico da torcida (bandeirão + cartolinas + sinalizadores)
//    4 — sorteio no centro (moeda, capitães, apito)
//
//  Autocontido: Canvas próprio, câmera dirigida por beat, legendas via i18n,
//  botão de pular e preferência "não mostrar mais" (manager3d.ceremony).
// ============================================================================

import { CinematicActor } from "./cinematic/CinematicActor";
import { CinematicContext, type CinematicRuntimeState } from "./cinematic/cinematic-runtime";
import { capPointSize } from "@/game/point-size-guard";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

import { featureMessages } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { prefersReducedMotion } from "@/game/device";
import { storeCeremony } from "@/game/ceremony-prefs";
import { createCeremonyCompletion } from "@/game/ceremony-completion";
import { isOutputHeld, PREPARE_TIMEOUT_MS } from "@/game/composed-output";
import { MatchRendererStatus } from "@/components/game/MatchLoading";
import { ComposedOutput } from "@/components/game/post/ComposedOutput";
import { ClubFlag, TifoBanner, type ClubColors } from "@/components/game/stadium/ClubIdentity";
import { StadiumExterior } from "@/components/game/stadium/StadiumExterior";

const POINT_CAP = capPointSize(10);

const DRESSING_ROOM = {
  pt: { name: "Vestiário" },
  en: { name: "Dressing room" },
  es: { name: "Vestuario" },
};
const BEAT_LEN = [5, 5, 5, 4.5, 4.5];
const QUICK = [2, 2.5, 2];
const QUICK_CAM = [0, 5, 1];
const TOTAL = BEAT_LEN.reduce((a, b) => a + b, 0);

type RoomLight = {
  position: [number, number, number];
  color: string;
  intensity: number;
  distance: number;
};
const NO_LIGHT: RoomLight = { position: [0, 3, 0], color: "#ffffff", intensity: 0, distance: 1 };
/** Lamps of the tunnel (1) and the dressing room (5), floodlights of the others. */
const ROOM_LIGHTS: Record<number, readonly [RoomLight, RoomLight]> = {
  1: [
    { position: [0, 2.8, -3], color: "#d7e9ff", intensity: 10, distance: 7 },
    { position: [0, 2.8, 3.5], color: "#fff1cf", intensity: 22, distance: 12 },
  ],
  2: [
    { position: [-7, 7, 7], color: "#e6f0ff", intensity: 90, distance: 30 },
    { position: [7, 7, 7], color: "#fff3dc", intensity: 90, distance: 30 },
  ],
  3: [
    { position: [-6, 7, 1], color: "#e6f0ff", intensity: 110, distance: 26 },
    { position: [6, 7, 1], color: "#fff3dc", intensity: 110, distance: 26 },
  ],
  4: [
    { position: [5, 5, 4], color: "#fff3dc", intensity: 55, distance: 20 },
    { position: [-5, 6, 2], color: "#e6f0ff", intensity: 45, distance: 20 },
  ],
  5: [{ position: [0, 2.75, 1.1], color: "#ffe8c1", intensity: 9, distance: 7 }, NO_LIGHT],
};

/**
 * Two lamps in every beat, dark where a beat has none. The number of lamps is
 * part of each program, so a cut that changed it rebuilt every material and
 * stopped the page.
 */
export function RoomLights({ beat }: { beat: number }) {
  return (ROOM_LIGHTS[beat] ?? [NO_LIGHT, NO_LIGHT]).map((light, k) => (
    <pointLight key={k} {...light} />
  ));
}

const BeatShown = createContext(true);
/**
 * Every beat stands in the scene from the start, hidden until its cut, so all
 * their programs are ready before the first picture.
 */
function Beat({ shown, children }: { shown: boolean; children: ReactNode }) {
  return (
    <group visible={shown}>
      <BeatShown.Provider value={shown}>{children}</BeatShown.Provider>
    </group>
  );
}
const noEffects = () => Promise.resolve(null);

function beatAt(time: number, lengths = BEAT_LEN): { index: number; progress: number } {
  let acc = 0;
  for (let k = 0; k < lengths.length; k++) {
    const len = lengths[k]!;
    if (time < acc + len) return { index: k, progress: (time - acc) / len };
    acc += len;
  }
  return { index: lengths.length - 1, progress: 1 };
}

// câmera por beat: [de, para, alvo]
const CAMS: Array<[[number, number, number], [number, number, number], [number, number, number]]> =
  [
    [
      [-24, 10, 57],
      [-13, 8, 49],
      [-2, 7, 11],
    ],
    [
      [-0.28, 1.8, -7.4],
      [0.24, 1.59, -3.4],
      [0, 1.33, 7],
    ],
    [
      [0, 2.7, 13],
      [0, 2.2, 10],
      [0, 1.3, 0],
    ],
    [
      [0, 3.4, 15],
      [0, 6.4, 17],
      [0, 3.4, -6],
    ],
    [
      [5, 2.8, 7],
      [3.4, 2, 4.8],
      [0, 1, 0],
    ],
    [
      [-2.6, 1.6, 2.9],
      [0.95, 1.36, 1.84],
      [0, 1.28, 0],
    ],
  ];

const smooth = (p: number) => p * p * (3 - 2 * p);

/** Diretor: relógio único, corte por beat e travelling dentro do beat. */
function Director({
  short,
  story,
  onBeat,
  onDone,
}: {
  short: boolean;
  /** Seconds since the first picture. It stands still in a hidden tab. */
  story: RefObject<number>;
  onBeat: (b: number) => void;
  onDone: () => void;
}) {
  const beatRef = useRef(-1);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const beatCb = useRef(onBeat);
  beatCb.current = onBeat;
  const fast = useMemo(() => prefersReducedMotion(), []);
  const look = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ gl, camera, size }, dt) => {
    if (isOutputHeld(gl)) return;
    if (!document.hidden) story.current += Math.min(dt, 0.08);
    const time = story.current * (fast ? 2.6 : 1);
    if (time >= (short ? 6.5 : TOTAL)) {
      doneRef.current();
      return;
    }
    const sample = beatAt(time, short ? QUICK : BEAT_LEN);
    const index = short ? QUICK_CAM[sample.index]! : sample.index,
      progress = sample.progress;
    if (index !== beatRef.current) {
      beatRef.current = index;
      beatCb.current(index);
    }
    const [a, b, l] = CAMS[index]!;
    const p = smooth(Math.min(1, Math.max(0, progress)));
    camera.position.set(
      a[0] + (b[0] - a[0]) * p,
      a[1] + (b[1] - a[1]) * p,
      a[2] + (b[2] - a[2]) * p,
    );
    look.set(l[0], l[1], l[2]);
    if (index === 0) {
      // The portrait crop needs space for the gates, marquee and bus lane.
      // Keep the camera on the same side of the road throughout the dolly.
      const portrait =
        1 - THREE.MathUtils.smoothstep(size.width / Math.max(1, size.height), 0.48, 1.32);
      camera.position.x += portrait * (10 - 4 * p);
      camera.position.z += portrait * (8 + 2 * p);
      look.x -= portrait * (2.8 - p * 3);
    }
    camera.lookAt(look);
  });
  return null;
}

/** Boneco simples da cerimônia: camisa, cabeça e pernas que balançam. */
function MiniPlayer({
  shirt,
  shorts,
  skin = "#c98d63",
  walk = false,
  phase = 0,
}: {
  shirt: string;
  shorts: string;
  skin?: string;
  walk?: boolean;
  phase?: number;
}) {
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!walk) return;
    const s = Math.sin(clock.elapsedTime * 7 + phase) * 0.55;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
  });
  return (
    <group>
      <mesh position={[0, 1.08, 0]}>
        <capsuleGeometry args={[0.17, 0.42, 3, 8]} />
        <meshStandardMaterial color={shirt} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.456, 0]}>
        <cylinderGeometry args={[0.071, 0.083, 0.19, 7]} />
        <meshStandardMaterial color={skin} />
      </mesh>
      <mesh position={[0, 1.697, -0.016]}>
        <sphereGeometry args={[0.119, 10, 6, 0, Math.PI * 2, 0, 1.45]} />
        <meshStandardMaterial color="#241917" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[0.17 * side, 1.32, 0]} rotation={[0.14, 0, side * 0.16]}>
          <mesh position={[0, -0.06, 0]}>
            <capsuleGeometry args={[0.066, 0.14, 2, 6]} />
            <meshStandardMaterial color={shirt} />
          </mesh>
          <mesh position={[0, -0.34, 0.015]} rotation={[-0.16, 0, 0]}>
            <capsuleGeometry args={[0.045, 0.34, 2, 6]} />
            <meshStandardMaterial color={skin} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.64, 0]}>
        <sphereGeometry args={[0.115, 10, 10]} />
        <meshStandardMaterial color={skin} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <capsuleGeometry args={[0.15, 0.1, 3, 8]} />
        <meshStandardMaterial color={shorts} roughness={0.85} />
      </mesh>
      <group ref={legL} position={[-0.08, 0.62, 0]}>
        <mesh position={[0, -0.57, 0.035]} scale={[0.07, 0.055, 0.128]}>
          <sphereGeometry args={[1, 8, 5]} />
          <meshStandardMaterial color="#17191f" />
        </mesh>
        <mesh position={[0, -0.436, 0]}>
          <cylinderGeometry args={[0.069, 0.055, 0.224, 7]} />
          <meshStandardMaterial color={shorts} />
        </mesh>
        <mesh position={[0, -0.3, 0]}>
          <capsuleGeometry args={[0.06, 0.44, 3, 6]} />
          <meshStandardMaterial color={skin} roughness={0.85} />
        </mesh>
      </group>
      <group ref={legR} position={[0.08, 0.62, 0]}>
        <mesh position={[0, -0.57, 0.035]} scale={[0.07, 0.055, 0.128]}>
          <sphereGeometry args={[1, 8, 5]} />
          <meshStandardMaterial color="#17191f" />
        </mesh>
        <mesh position={[0, -0.436, 0]}>
          <cylinderGeometry args={[0.069, 0.055, 0.224, 7]} />
          <meshStandardMaterial color={shorts} />
        </mesh>
        <mesh position={[0, -0.3, 0]}>
          <capsuleGeometry args={[0.06, 0.44, 3, 6]} />
          <meshStandardMaterial color={skin} roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
}

const SKINS = ["#c98d63", "#8a5a3b", "#5a3a26", "#e0b08a", "#a9714b"];

/** Beat 1: coluna saindo do túnel em direção ao gramado. */
const Walkout = memo(function Walkout({ home, away }: { home: ClubColors; away: ClubColors }) {
  const runtime = useOpeningRuntime();
  const walkers = useMemo(
    () =>
      Array.from({ length: 16 }, (_, k) => ({
        home: k % 2 === 0,
        offset: Math.floor(k / 2) * 1.65,
        skin: SKINS[k % SKINS.length]!,
      })),
    [],
  );
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const t = runtime.clock.time;
    for (let k = 0; k < walkers.length; k++) {
      const g = refs.current[k];
      if (!g) continue;
      const w = walkers[k]!;
      const z = -4.8 + w.offset + t * 1.35;
      g.position.set(w.home ? -0.7 : 0.7, Math.abs(Math.sin(t * 7 + k)) * 0.04, z);
    }
  });
  return (
    <group>
      {/* gramado */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4]}>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#1d7a3a" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.015, -3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.2, 14]} />
        <meshStandardMaterial color="#182636" />
      </mesh>
      <mesh position={[0, 3.36, -3]}>
        <boxGeometry args={[5.35, 0.22, 14]} />
        <meshStandardMaterial color="#101d2c" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 2.65, 1.6, -3]}>
            <boxGeometry args={[0.18, 3.45, 14]} />
            <meshStandardMaterial color="#273851" />
          </mesh>
          <mesh position={[side * 2.54, 1.45, -3]}>
            <boxGeometry args={[0.035, 1.17, 14]} />
            <meshStandardMaterial color={side < 0 ? home.primary : away.primary} />
          </mesh>
          {[0.23, 2.15, 3.1].map((y) => (
            <mesh key={y} position={[side * 2.51, y, -3]}>
              <boxGeometry args={[0.045, 0.035, 14]} />
              <meshBasicMaterial color={y > 1 ? "#daecff" : "#82eac2"} />
            </mesh>
          ))}
          {[-5, -2, 1, 3.8].map((z) => (
            <mesh key={z} position={[side * 2.47, 1.63, z]}>
              <boxGeometry args={[0.13, 3.32, 0.12]} />
              <meshStandardMaterial color="#17232d" />
            </mesh>
          ))}
          <mesh position={[side * 1.22, 3.2, -3]}>
            <boxGeometry args={[0.13, 0.035, 14]} />
            <meshBasicMaterial color="#effaff" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 5, 24]}>
        <planeGeometry args={[64, 13]} />
        <meshBasicMaterial color="#83a5c1" />
      </mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[0, i * 0.53 + 0.25, 17 + i * 0.48]}>
          <boxGeometry args={[45, 0.55, 0.55]} />
          <meshStandardMaterial color={i % 3 === 0 ? home.primary : "#2f4356"} />
        </mesh>
      ))}
      <mesh position={[0, 4.04, 19]}>
        <boxGeometry args={[46, 0.26, 1]} />
        <meshBasicMaterial color="#ffeacf" />
      </mesh>
      <mesh position={[0, 0.025, 12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[40, 0.1]} />
        <meshBasicMaterial color="#f4f6ed" />
      </mesh>
      <CinematicContext.Provider value={runtime}>
        {walkers.map((w, k) => (
          <group key={k} ref={(el) => void (refs.current[k] = el)}>
            {k < 2 ? (
              <CinematicActor
                x={0}
                z={0}
                seed={k ? 71 : 29}
                pose="walk"
                costume="player"
                color={w.home ? home.primary : away.primary}
                shorts={w.home ? home.secondary : away.secondary}
              />
            ) : (
              <MiniPlayer
                shirt={w.home ? home.primary : away.primary}
                shorts={w.home ? home.secondary : away.secondary}
                skin={w.skin}
                walk
                phase={k * 1.3}
              />
            )}
          </group>
        ))}
      </CinematicContext.Provider>
    </group>
  );
});

const STAND = { rows: 9, seats: 64, width: 46 } as const;

/** A full stand in the club's colours: steps, people and a row of floodlights. */
const NightStand = memo(function NightStand({ club }: { club: ClubColors }) {
  const steps = useRef<THREE.InstancedMesh>(null);
  const people = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const put = new THREE.Object3D();
    const color = new THREE.Color();
    const shirts = [club.primary, club.primary, club.secondary, "#e9ecef", "#27313d"];
    let k = 0;
    for (let row = 0; row < STAND.rows; row++) {
      put.scale.set(STAND.width, 0.55, 0.95);
      put.position.set(0, 0.28 + row * 0.52, -row * 0.9);
      put.updateMatrix();
      steps.current?.setMatrixAt(row, put.matrix);
      for (let seat = 0; seat < STAND.seats; seat++) {
        // A fixed scatter: the same crowd in every match, nobody in a perfect grid.
        const chance = Math.abs(Math.sin(row * 91.7 + seat * 47.3) * 9973) % 1;
        const size = 0.8 + chance * 0.35;
        put.scale.set(size, size, size);
        put.position.set(
          (seat / (STAND.seats - 1) - 0.5) * (STAND.width - 1) + (chance - 0.5) * 0.3,
          0.86 + row * 0.52 + chance * 0.12,
          -row * 0.9 + 0.1,
        );
        put.updateMatrix();
        people.current?.setMatrixAt(k, put.matrix);
        people.current?.setColorAt(k++, color.set(shirts[Math.floor(chance * 50) % 5]!));
      }
    }
    for (const mesh of [steps.current, people.current])
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    if (people.current?.instanceColor) people.current.instanceColor.needsUpdate = true;
  }, [club.primary, club.secondary]);
  const top = STAND.rows * 0.52 + 2.6;
  return (
    <group>
      <instancedMesh ref={steps} args={[undefined, undefined, STAND.rows]} frustumCulled={false}>
        <boxGeometry />
        <meshStandardMaterial color="#1b2431" roughness={0.95} />
      </instancedMesh>
      <instancedMesh
        ref={people}
        args={[undefined, undefined, STAND.rows * STAND.seats]}
        frustumCulled={false}
      >
        <capsuleGeometry args={[0.17, 0.32, 2, 6]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <mesh position={[0, top, -STAND.rows * 0.45]}>
        <boxGeometry args={[STAND.width + 2, 0.3, STAND.rows]} />
        <meshStandardMaterial color="#1b2431" roughness={0.95} />
      </mesh>
      {[-18, -10.8, -3.6, 3.6, 10.8, 18].map((x) => (
        <mesh key={x} position={[x, top - 0.2, 0.1]}>
          <boxGeometry args={[3.2, 0.22, 0.12]} />
          <meshBasicMaterial color="#eef6ff" />
        </mesh>
      ))}
    </group>
  );
});

/** Mown turf: broad stripes, as on the match pitch. */
function MownTurf() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[60, 44]} />
        <meshStandardMaterial color="#2f7440" roughness={0.95} />
      </mesh>
      {[-24, -16, -8, 0, 8, 16, 24].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.004, 0]}>
          <planeGeometry args={[4, 44]} />
          <meshStandardMaterial color="#285f36" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

const REFEREE = { shirt: "#101318", shorts: "#0b0e12" } as const;

/** Beat 2: fileiras perfiladas, bandeiras e flashes da imprensa. */
const Lineup = memo(function Lineup({ home, away }: { home: ClubColors; away: ClubColors }) {
  const flashes = useRef<(THREE.Mesh | null)[]>([]);
  const spots = useMemo(
    () =>
      [
        [-9, 3, -12.2],
        [7, 4, -14],
        [0, 1.95, -10.4],
        [12, 3.5, -13.1],
        [-13, 1.45, -9.5],
      ] as Array<[number, number, number]>,
    [],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let k = 0; k < spots.length; k++) {
      const m = flashes.current[k];
      if (!m) continue;
      const on = Math.sin(t * 3.1 + k * 2.4) + Math.sin(t * 7.7 + k) > 1.55;
      m.visible = on;
    }
  });
  const runtime = useOpeningRuntime();
  // One line facing the lens, a team on each side of the referee; the captains stand by him.
  const team = (club: ClubColors, side: -1 | 1) =>
    Array.from({ length: 10 }, (_, k) => (
      <group key={k} position={[side * (1.95 + k * 0.82), 0, 0]}>
        <MiniPlayer
          shirt={club.primary}
          shorts={club.secondary}
          skin={SKINS[(k * 3 + (side + 1) / 2) % SKINS.length]!}
        />
      </group>
    ));
  return (
    <group>
      <MownTurf />
      <group position={[0, 0, -9]}>
        <NightStand club={home} />
      </group>
      {/* faixa central */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <planeGeometry args={[0.14, 34]} />
        <meshBasicMaterial color="#e8f2e8" transparent opacity={0.85} />
      </mesh>
      {team(home, -1)}
      {team(away, 1)}
      <CinematicContext.Provider value={runtime}>
        <CinematicActor
          x={-1.1}
          z={0.1}
          seed={29}
          costume="player"
          color={home.primary}
          shorts={home.secondary}
        />
        <CinematicActor
          x={0}
          z={0.3}
          seed={53}
          costume="player"
          color={REFEREE.shirt}
          shorts={REFEREE.shorts}
        />
        <CinematicActor
          x={1.1}
          z={0.1}
          seed={71}
          costume="player"
          color={away.primary}
          shorts={away.secondary}
        />
      </CinematicContext.Provider>
      <mesh position={[0.36, 0.13, 0.75]}>
        <sphereGeometry args={[0.11, 16, 12]} />
        <meshStandardMaterial color="#f2f4f6" roughness={0.5} />
      </mesh>
      <ClubFlag club={home} position={[-10.6, 0, -2]} scale={1.3} />
      <ClubFlag club={away} position={[10.6, 0, -2]} scale={1.3} />
      {spots.map((p, k) => (
        <mesh key={k} ref={(el) => void (flashes.current[k] = el)} position={p} visible={false}>
          <circleGeometry args={[0.24, 12]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
        </mesh>
      ))}
    </group>
  );
});

/** Beat 3: bandeirão, cartolinas e sinalizadores da torcida mandante. */
const Tifo = memo(function Tifo({ home }: { home: ClubColors }) {
  const cards = useRef<THREE.InstancedMesh>(null);
  const sparks = useRef<THREE.Points>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const palette = useMemo(() => [home.primary, home.secondary, "#f2f4f6"], [home]);
  // mosaico forma a sigla: cartolinas claras desenham as letras no pano escuro
  useEffect(() => {
    const m = cards.current;
    if (!m) return;
    const color = new THREE.Color();
    let k = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 16; c++) {
        const letter = (c + r * 3) % 5 < 2;
        m.setColorAt(k++, color.set(palette[letter ? 2 : r % 2]!));
      }
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [palette]);
  const sparkPos = useMemo(() => {
    const arr = new Float32Array(2 * 40 * 3);
    for (let k = 0; k < 80; k++) {
      const side = k < 40 ? -9 : 9;
      arr[k * 3] = side + (Math.random() - 0.5) * 0.6;
      arr[k * 3 + 1] = Math.random() * 4;
      arr[k * 3 + 2] = -4 + (Math.random() - 0.5) * 0.6;
    }
    return arr;
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const m = cards.current;
    if (m) {
      let k = 0;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 16; c++) {
          dummy.position.set(-11.5 + c * 1.55, 1.7 + r * 0.75, -7.5 - r * 0.5);
          dummy.rotation.x = -0.25 + Math.sin(t * 5 + c * 0.7 + r) * 0.28;
          dummy.updateMatrix();
          m.setMatrixAt(k++, dummy.matrix);
        }
      }
      m.instanceMatrix.needsUpdate = true;
    }
    const p = sparks.current;
    if (p) {
      const pos = p.geometry.getAttribute("position");
      for (let k = 0; k < 80; k++) {
        let y = pos.getY(k) + 0.035 + (k % 5) * 0.008;
        if (y > 4.2) y = 0.3;
        pos.setY(k, y);
        pos.setX(k, pos.getX(k) + Math.sin(t * 6 + k) * 0.004);
      }
      pos.needsUpdate = true;
    }
  });
  return (
    <group>
      <MownTurf />
      <group position={[0, 0, -8.2]}>
        <NightStand club={home} />
      </group>
      <TifoBanner club={home} width={17} height={3.4} position={[0, 4.6, -7]} />
      <instancedMesh ref={cards} args={[undefined, undefined, 64]} frustumCulled={false}>
        <boxGeometry args={[1.1, 0.8, 0.06]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <points ref={sparks} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparkPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          {...POINT_CAP}
          color={home.secondary}
          size={0.16}
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      </points>
      {/* brilho dos sinalizadores no chão */}
      {[-9, 9].map((x) => (
        <mesh key={x} position={[x, 0.06, -4]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.6, 20]} />
          <meshBasicMaterial color={home.primary} transparent opacity={0.35} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
});

/** Beat 4: moeda ao ar no círculo central. */
const CoinToss = memo(function CoinToss({
  home,
  away,
  story,
}: {
  home: ClubColors;
  away: ClubColors;
  story: RefObject<number>;
}) {
  const coin = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const t = story.current;
    // a moeda gira durante o beat e cai no último segundo
    const local = (t - (TOTAL - BEAT_LEN[4]!)) / BEAT_LEN[4]!;
    if (coin.current) {
      coin.current.rotation.y = t * 9;
      coin.current.rotation.x = 0.5;
      const land = Math.max(0, Math.min(1, (local - 0.72) / 0.28));
      const bounce = land < 1 ? 0 : Math.abs(Math.sin((local - 1) * 40)) * 0.06 * (1 - land);
      coin.current.position.y = 1.75 - smooth(land) * 1.6 + bounce;
    }
  });
  const runtime = useOpeningRuntime();
  return (
    <group>
      <MownTurf />
      <group position={[-7.4, 0, -10.3]} rotation={[0, 0.62, 0]}>
        <NightStand club={home} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[1.9, 2.05, 48]} />
        <meshBasicMaterial color="#e8f2e8" transparent opacity={0.9} />
      </mesh>
      <mesh position={[0, 0.16, 0.6]}>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshStandardMaterial color="#f2f4f6" roughness={0.5} />
      </mesh>
      <CinematicContext.Provider value={runtime}>
        <CinematicActor
          x={-0.95}
          z={0}
          rot={1.05}
          seed={29}
          costume="player"
          color={home.primary}
          shorts={home.secondary}
        />
        <CinematicActor
          x={0.95}
          z={-0.1}
          rot={-0.75}
          seed={71}
          costume="player"
          color={away.primary}
          shorts={away.secondary}
        />
        <CinematicActor
          x={0}
          z={-0.95}
          rot={0.4}
          seed={53}
          costume="player"
          color={REFEREE.shirt}
          shorts={REFEREE.shorts}
        />
      </CinematicContext.Provider>
      <mesh ref={coin} position={[0, 1.75, 0]}>
        <cylinderGeometry args={[0.14, 0.14, 0.03, 20]} />
        <meshStandardMaterial color="#e8b93c" metalness={0.85} roughness={0.25} />
      </mesh>
    </group>
  );
});

function LockerShirt({ home, number }: { home: ClubColors; number: number }) {
  const map = useMemo(() => {
    const sheet = document.createElement("canvas");
    sheet.width = 192;
    sheet.height = 256;
    const c = sheet.getContext("2d");
    if (!c) return null;
    c.fillStyle = home.primary;
    c.fillRect(0, 0, 192, 256);
    c.fillStyle = home.secondary;
    c.fillRect(0, 238, 192, 6);
    c.fillRect(0, 10, 192, 5);
    c.shadowColor = "#070e18";
    c.shadowBlur = 6;
    c.textAlign = "center";
    c.font = "700 25px system-ui";
    c.fillText(home.short, 96, 62, 165);
    c.font = "900 130px system-ui";
    c.fillText(String(number), 96, 194, 162);
    const texture = new THREE.CanvasTexture(sheet);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [home.primary, home.secondary, home.short, number]);
  useEffect(() => () => map?.dispose(), [map]);
  return (
    <group>
      <mesh position={[0, 1.58, -0.09]}>
        <boxGeometry args={[0.54, 0.72, 0.08]} />
        <meshStandardMaterial map={map} roughness={0.84} />
      </mesh>
      <mesh position={[0, 1.955, -0.09]}>
        <torusGeometry args={[0.088, 0.014, 6, 18, Math.PI]} />
        <meshStandardMaterial color="#aaa395" />
      </mesh>
      <mesh position={[0, 2.04, -0.09]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.016, 1, 6]} />
        <meshStandardMaterial color="#adaeaa" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.32, 1.78, -0.09]} rotation={[0, 0, side * 0.47]}>
          <mesh>
            <boxGeometry args={[0.2, 0.265, 0.09]} />
            <meshStandardMaterial color={home.primary} />
          </mesh>
          <mesh position={[0, -0.115, 0]}>
            <boxGeometry args={[0.205, 0.037, 0.095]} />
            <meshStandardMaterial color={home.secondary} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
function useOpeningRuntime() {
  const runtime = useMemo<CinematicRuntimeState>(
    () => ({
      clock: { time: 0, dt: 0, lineTime: 0 },
      focus: new THREE.Vector3(0, 1.5, 1.7),
      quality: "media",
      reduced: false,
      stopped: false,
    }),
    [],
  );
  const shown = useContext(BeatShown);
  const gl = useThree((state) => state.gl);
  useFrame((_, dt) => {
    runtime.clock.dt = shown && !isOutputHeld(gl) ? Math.min(0.05, dt) : 0;
    runtime.clock.time += runtime.clock.dt;
    runtime.clock.lineTime = runtime.clock.time;
  }, -1);
  return runtime;
}
function TeamRoom({ home }: { home: ClubColors }) {
  const runtime = useOpeningRuntime();
  return (
    <group>
      <mesh position={[0, -0.1, 0]}>
        <boxGeometry args={[16, 0.2, 14]} />
        <meshStandardMaterial color="#303338" />
      </mesh>
      <mesh position={[0, 0.38, -0.59]}>
        <boxGeometry args={[11, 0.14, 0.59]} />
        <meshStandardMaterial color="#916748" />
      </mesh>
      {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => (
        <group position={[i * 1.09, 0, -1]} key={i}>
          <mesh position={[0, 1.4, -0.3]}>
            <boxGeometry args={[1.09, 2.8, 0.14]} />
            <meshStandardMaterial color="#182533" />
          </mesh>
          <mesh position={[-0.5, 1.4, 0]}>
            <boxGeometry args={[0.075, 2.8, 0.58]} />
            <meshStandardMaterial color="#583c2d" />
          </mesh>
          <mesh position={[0, 2.33, 0]}>
            <boxGeometry args={[0.91, 0.034, 0.16]} />
            <meshBasicMaterial color="#ffefd1" />
          </mesh>
          <LockerShirt home={home} number={i + 6} />
        </group>
      ))}
      <CinematicContext.Provider value={runtime}>
        <CinematicActor
          x={0}
          z={0.05}
          color={home.primary}
          shorts={home.secondary}
          costume="player"
          role="captain"
          seed={29}
          rot={-0.56}
        />
      </CinematicContext.Provider>
      <mesh position={[0, 0.008, 0.08]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.35, 0.23, 1]}>
        <circleGeometry args={[1, 24]} />
        <meshBasicMaterial color="#020408" transparent opacity={0.49} depthWrite={false} />
      </mesh>
    </group>
  );
}
export function PrematchCeremony({
  short = false,
  home,
  away,
  onDone,
}: {
  short?: boolean;
  home: ClubColors;
  away: ClubColors;
  onDone: () => void;
}) {
  const { t, lang } = useT();
  const [beat, setBeat] = useState(0);
  const [drawn, setDrawn] = useState(false);
  const story = useRef(0);
  const cut = useCallback((next: number) => {
    setBeat(next);
    setDrawn(true);
  }, []);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const [fading, setFading] = useState(false);

  // A Safari/WebGL context loss must not leave the match forever at 0-0.
  // The watchdog is wall-clock based and independent of Canvas useFrame.
  const completionRef = useRef<ReturnType<typeof createCeremonyCompletion> | null>(null);
  useEffect(() => {
    const completion = createCeremonyCompletion(
      () => doneRef.current(),
      Math.ceil((short ? QUICK : BEAT_LEN).reduce((sum, duration) => sum + duration, 0) * 1000) +
        PREPARE_TIMEOUT_MS +
        6_000,
    );
    completionRef.current = completion;
    return () => {
      completionRef.current = null;
      completion.cancel();
    };
  }, [short]);
  const skipRef = useRef<HTMLButtonElement>(null);
  // The keyboard starts inside the dialog, on what it asks: skip or watch.
  useEffect(() => skipRef.current?.focus({ preventScroll: true }), []);
  const finishCeremony = () => completionRef.current?.complete();

  // Enter/Espaço pula a cerimônia; a saída tem um fade rápido
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing)
        return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("button, input, select, textarea, a, [contenteditable='true']")
      )
        return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        completionRef.current?.complete();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setFading(true);
    const id = window.setTimeout(() => setFading(false), 60);
    return () => window.clearTimeout(id);
  }, [beat]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black"
      role="dialog"
      aria-modal="true"
      aria-label={t("ceremony.pregame")}
    >
      <Canvas
        dpr={[1, 1.75]}
        gl={{ antialias: true }}
        camera={{ fov: 55, near: 0.1, far: 220, position: [-24, 10, 57] }}
        onCreated={({ gl }) => {
          // Reading the log of each program waits for the driver.
          if (!import.meta.env.DEV) gl.debug.checkShaderErrors = false;
        }}
      >
        <color attach="background" args={[beat === 0 ? "#172b49" : "#04070c"]} />
        <fog attach="fog" args={[beat === 0 ? "#314a68" : "#04070c", 55, 160]} />
        <hemisphereLight args={["#8fb4ff", "#0a0f0a", beat === 0 ? 1.6 : 0.65]} />
        <directionalLight position={[18, 30, 14]} intensity={1.6} color="#fff2d9" />
        <directionalLight position={[-14, 22, -10]} intensity={0.5} color="#9fc0ff" />
        <RoomLights beat={beat} />
        <Director short={short} story={story} onBeat={cut} onDone={finishCeremony} />
        <Beat shown={beat === 0}>
          <StadiumExterior club={home} />
        </Beat>
        <Beat shown={beat === 1}>
          <Walkout home={home} away={away} />
        </Beat>
        {short ? (
          <Beat shown={beat === 5}>
            <TeamRoom home={home} />
          </Beat>
        ) : (
          <>
            <Beat shown={beat === 2}>
              <Lineup home={home} away={away} />
            </Beat>
            <Beat shown={beat === 3}>
              <Tifo home={home} />
            </Beat>
            <Beat shown={beat === 4}>
              <CoinToss home={home} away={away} story={story} />
            </Beat>
          </>
        )}
        <ComposedOutput enabled={false} load={noEffects} holdStart>
          {() => null}
        </ComposedOutput>
      </Canvas>

      {drawn ? null : (
        <p
          role="status"
          className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-white/80"
        >
          <MatchRendererStatus phase="starting3D" />
        </p>
      )}

      {/* corte seco: flash de 120ms a cada beat */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-black transition-opacity duration-[var(--motion-press)] ${fading ? "opacity-60" : "opacity-0"}`}
      />

      {/* placar do confronto */}
      <div className="absolute inset-x-0 top-4 flex justify-center">
        <div className="flex items-center gap-3 rounded-full bg-black/75 px-6 py-2 text-white">
          <span
            className="h-3 w-3 rounded-full ring-1 ring-white/60"
            style={{ background: home.primary }}
          />
          <span className="font-semibold">{home.short}</span>
          <span className="text-xs text-white/75">{t("ceremony.pregame")}</span>
          <span className="font-semibold">{away.short}</span>
          <span
            className="h-3 w-3 rounded-full ring-1 ring-white/60"
            style={{ background: away.primary }}
          />
        </div>
      </div>

      {/* legenda + progresso + ações */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-6 pt-12">
        <p key={beat} className="text-center font-display text-xl text-white md:text-2xl">
          {beat === 5 ? featureMessages(lang, DRESSING_ROOM).name : t(`ceremony.beat${beat}`)}
        </p>
        <div className="mt-3 flex justify-center gap-2" aria-hidden="true">
          {(short ? QUICK : BEAT_LEN).map((_, k) => (
            <span
              key={k}
              className={`h-1 w-8 rounded-full ${k <= (short ? QUICK_CAM.indexOf(beat) : beat) ? "bg-primary" : "bg-white/25"}`}
            />
          ))}
        </div>
        <div className="mt-3 flex justify-center gap-2">
          <button
            ref={skipRef}
            type="button"
            onClick={finishCeremony}
            className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
          >
            {t("ceremony.skip")}
          </button>
          <button
            type="button"
            onClick={() => {
              storeCeremony(false);
              finishCeremony();
            }}
            className="min-h-11 rounded-lg border border-white/30 bg-black/75 px-4 text-sm font-semibold text-white"
          >
            {t("ceremony.hide")}
          </button>
        </div>
      </div>
    </div>
  );
}
