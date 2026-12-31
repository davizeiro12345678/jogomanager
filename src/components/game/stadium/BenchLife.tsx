// ============================================================================
//  BenchLife.tsx
//  Banco de reservas vivo: reservas sentados que vibram no gol, os dois
//  treinadores andando ao lado do próprio banco (comemoram, desesperam,
//  apontam) e três atletas de cada time aquecendo atrás do gol.
//
//  Custo: tudo vira uma malha só em RigidActorBatch; bonecos só na qualidade
//  alta e média (7/4 por lado); aquecimento só na alta. Animações em useFrame.
// ============================================================================

import { useFrame } from "@react-three/fiber";
import { memo, useRef } from "react";
import type React from "react";
import * as THREE from "three";

import { censusRef } from "@/game/scene-census";
import { RigidActorBatch } from "./RigidActorBatch";
import { shade } from "@/game/player-model";
import { STAFF_TORSO_DEPTH, STAFF_TORSO_PROFILE } from "@/game/sideline-figure";
import { FIELD_X, FIELD_Z, type SimView } from "@/game/sim";

type Point = [number, number, number];

const DARK = "#171b22";
const SHOE = "#0d0f13";
const BIB = "#c3cf3d";
const SKINS = ["#c98d63", "#8a5a3b", "#5a3a26", "#e0b08a"];

/** Um segmento do corpo: raio, comprimento reto e cor. */
function Part({
  size: [radius, length],
  color,
  at = [0, 0, 0],
  turn = [0, 0, 0],
}: {
  size: [number, number];
  color: string;
  at?: Point;
  turn?: Point;
}) {
  return (
    <mesh position={at} rotation={turn}>
      <capsuleGeometry args={[radius, length, 2, 7]} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  );
}

/** Peito com ombros, cintura e gola, e a cabeça que ele carrega. O quadril fica
 * na origem, para o tronco inclinar por ele. */
function Upper({ color, skin, hair = "#1d1613" }: { color: string; skin: string; hair?: string }) {
  return (
    <>
      <mesh position={[0, 0.32, 0]} scale={[1, 1, STAFF_TORSO_DEPTH]}>
        <latheGeometry args={[STAFF_TORSO_PROFILE, 10]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <Part size={[0.052, 0.06]} color={skin} at={[0, 0.68, 0.01]} />
      <mesh position={[0, 0.81, 0.02]} scale={[0.9, 1.18, 1]}>
        <sphereGeometry args={[0.104, 10, 8]} />
        <meshStandardMaterial color={skin} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.82, 0.015]} scale={[0.94, 1.14, 1.03]} rotation={[-0.28, 0, 0]}>
        <sphereGeometry args={[0.112, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={hair} roughness={0.85} />
      </mesh>
    </>
  );
}

export type Quality = "alta" | "media" | "baixa";

const BENCH_Z = FIELD_Z + 3.85;
/** Entre os dois bancos, atrás da linha em que o assistente corre. */
const TECH_Z = FIELD_Z + 2.7;
/** Hips of a reserve on the dugout seat, whose cushion ends at 0.82 m. */
const SEATED_Y = 0.86;
/** Encostado, debruçado nos joelhos ou ereto. */
const LEANS = [-0.12, 0.4, 0.08];

/** Reserva sentado: uns de agasalho, outros já de colete; pula no gol. */
const Seated = memo(function Seated({
  x,
  club,
  index,
  bounce,
}: {
  x: number;
  club: string;
  index: number;
  bounce: React.MutableRefObject<number>;
}) {
  const g = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const phase = index * 1.7;
  const lean = LEANS[index % 3]!;
  const skin = SKINS[(index * 2 + 1 + (index >> 1)) % 4]!;
  const ready = index % 3 === 1;
  // Escuro como um agasalho: na cor pura do clube ele sumia no encosto do banco.
  const sleeve = shade(club, ready ? -0.28 : -0.52);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const up = bounce.current > 0.5;
    if (torso.current)
      torso.current.rotation.x = up ? -0.1 : lean + Math.sin(t * 0.7 + phase) * 0.035;
    if (g.current) {
      g.current.position.y = SEATED_Y + (up ? Math.abs(Math.sin(t * 9 + phase)) * 0.35 : 0);
      g.current.rotation.y = Math.sin(t * 0.23 + phase) * 0.12;
    }
  }, -20);
  return (
    <group ref={g} position={[x, SEATED_Y, -BENCH_Z]}>
      <group ref={torso}>
        <Upper color={ready ? BIB : sleeve} skin={skin} />
      </group>
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* O braço desce do ombro inclinado até a mão que descansa na coxa. */}
          <Part
            size={[0.05, 0.22]}
            color={sleeve}
            at={[s * 0.22, 0.4 - Math.max(0, lean) * 0.2, 0.04 + lean * 0.42]}
            turn={[-0.3 - lean * 0.5, 0, s * 0.14]}
          />
          <Part
            size={[0.038, 0.2]}
            color={ready ? skin : sleeve}
            at={[s * 0.185, 0.19, 0.2 + lean * 0.42]}
            turn={[-1.15, 0, s * -0.25]}
          />
          <Part size={[0.036, 0.05]} color={skin} at={[s * 0.15, 0.13, 0.34 + lean * 0.42]} />
          <Part
            size={[0.074, 0.3]}
            color={DARK}
            at={[s * 0.1, 0.02, 0.25]}
            turn={[1.5, 0, s * -0.12]}
          />
          <Part
            size={[0.054, 0.26]}
            color={ready ? club : DARK}
            at={[s * 0.12, -0.16, 0.45]}
            turn={[(index % 2) * 0.2 - 0.1, 0, 0]}
          />
          <Part
            size={[0.042, 0.15]}
            color={SHOE}
            at={[s * 0.12, -0.315, 0.5]}
            turn={[1.57, 0, 0]}
          />
        </group>
      ))}
    </group>
  );
});

type Limbs = React.MutableRefObject<(THREE.Group | null)[]>;

/** Braços e pernas presos no ombro e no quadril: dois braços, depois as pernas. */
function StandingLimbs({
  limbs,
  sleeve,
  hand,
  leg,
  sock,
  bend,
}: {
  limbs: Limbs;
  sleeve: string;
  hand: string;
  leg: string;
  sock: string;
  /** Quanto o cotovelo dobra. */
  bend: number;
}) {
  return [-1, 1].map((s, i) => (
    <group key={s}>
      <group ref={(el) => void (limbs.current[i] = el)} position={[s * 0.215, 1.42, 0]}>
        <Part size={[0.05, 0.2]} color={sleeve} at={[0, -0.13, 0]} turn={[0, 0, s * 0.1]} />
        <group position={[s * 0.02, -0.27, 0]} rotation={[-bend, 0, 0]}>
          <Part size={[0.041, 0.2]} color={sleeve} at={[0, -0.12, 0]} />
          <Part size={[0.036, 0.05]} color={hand} at={[0, -0.28, 0]} />
        </group>
      </group>
      <group ref={(el) => void (limbs.current[i + 2] = el)} position={[s * 0.095, 0.88, 0]}>
        <Part size={[0.078, 0.32]} color={leg} at={[0, -0.18, 0]} />
        <Part size={[0.056, 0.32]} color={sock} at={[0, -0.6, -0.01]} />
        <Part size={[0.042, 0.16]} color={SHOE} at={[0, -0.835, 0.05]} turn={[1.57, 0, 0]} />
      </group>
    </group>
  ));
}

/** Treinador na área técnica: anda, comemora, desespera e aponta. */
function Coach({ sim, side, club }: { sim: SimView; side: 1 | -1; club: string }) {
  const g = useRef<THREE.Group>(null);
  const upper = useRef<THREE.Group>(null);
  const limbs: Limbs = useRef([]);
  const st = useRef({ mine: -1, theirs: -1, react: 0, joy: false, phase: side * 1.3 });
  const coat = side > 0 ? "#1b2027" : shade(club, -0.6);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const { home, away } = sim.stats;
    const [mine, theirs] = side > 0 ? [home.goals, away.goals] : [away.goals, home.goals];
    const s = st.current;
    if (s.mine >= 0 && mine + theirs > s.mine + s.theirs) {
      s.react = 3.2;
      s.joy = mine > s.mine;
    }
    s.mine = mine;
    s.theirs = theirs;
    s.react = Math.max(0, s.react - dt);
    const body = g.current;
    const [armL, armR, legL, legR] = limbs.current;
    if (!body || !armL || !armR || !legL || !legR || !upper.current) return;
    const reacting = s.react > 0;
    // Pula com os braços para o alto, ou leva as mãos à cabeça.
    body.position.y = reacting && s.joy ? Math.abs(Math.sin(t * 10)) * 0.3 : 0;
    upper.current.rotation.x = reacting ? (s.joy ? -0.12 : 0.3) : 0.03;
    if (reacting) {
      armL.rotation.x = armR.rotation.x = s.joy ? -2.7 : -2.2;
      legL.rotation.x = legR.rotation.x = 0;
      return;
    }
    s.phase += dt * 0.5;
    const pace = Math.cos(s.phase);
    // Os bancos ficam em x ∓14; cada um anda ao lado do seu.
    body.position.x = side * -4.4 + Math.sin(s.phase) * 2;
    body.rotation.y = pace * 1.2;
    const swing = Math.sin(t * 6) * 0.42 * Math.min(1, Math.abs(pace) * 1.6);
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.5;
    const pointing = Math.sin(t * 0.45 + side) > 0.72;
    armR.rotation.x += ((pointing ? -1.35 : swing * 0.5) - armR.rotation.x) * Math.min(1, dt * 8);
  }, -20);

  return (
    <group ref={g} position={[side * -4.4, 0, -TECH_Z]}>
      <group ref={upper} position={[0, 0.88, 0]}>
        <Upper color={coat} skin={SKINS[side > 0 ? 0 : 3]!} hair="#4a4643" />
        {/* cachecol do clube */}
        <mesh position={[0, 0.48, 0.125]} rotation={[-0.14, 0, 0]}>
          <boxGeometry args={[0.07, 0.34, 0.03]} />
          <meshStandardMaterial color={club} roughness={0.85} />
        </mesh>
      </group>
      <StandingLimbs
        limbs={limbs}
        sleeve={coat}
        hand={SKINS[side > 0 ? 0 : 3]!}
        leg={DARK}
        sock={DARK}
        bend={0.25}
      />
    </group>
  );
}

/** Um reserva trotando em volta dos cones, entre as placas e o muro atrás do gol. */
function Runner({ club, side, index }: { club: string; side: 1 | -1; index: number }) {
  const g = useRef<THREE.Group>(null);
  const limbs: Limbs = useRef([]);
  const skin = SKINS[(index + 1) % 4]!;
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = clock.elapsedTime;
    const a = t * 0.55 + (index * Math.PI * 2) / 3;
    const stride = t * 8 + index;
    g.current.position.set(
      side * (FIELD_X + 7.15) + Math.cos(a) * 1.3,
      Math.abs(Math.cos(stride)) * 0.05,
      Math.sin(a) * 6,
    );
    g.current.rotation.y = Math.atan2(-Math.sin(a) * 1.3, Math.cos(a) * 6);
    limbs.current.forEach((limb, i) => {
      // Braço e perna do mesmo lado vão em sentidos opostos.
      if (limb)
        limb.rotation.x = Math.sin(stride) * (i === 0 || i === 3 ? 1 : -1) * (i < 2 ? 0.7 : 0.6);
    });
  }, -20);
  return (
    <group ref={g}>
      <group position={[0, 0.88, 0]} rotation={[0.1, 0, 0]}>
        <Upper color={BIB} skin={skin} />
      </group>
      <StandingLimbs limbs={limbs} sleeve={club} hand={skin} leg={DARK} sock={club} bend={1.4} />
    </group>
  );
}

export const BenchLife = memo(function BenchLife({
  sim,
  quality,
  goalPulse,
}: {
  sim: SimView;
  quality: Quality;
  goalPulse: React.MutableRefObject<number>;
}) {
  const sides = [
    [1, sim.home.primary],
    [-1, sim.away.primary],
  ] as const;
  const count = quality === "alta" ? 7 : quality === "media" ? 4 : 0;

  return (
    <group ref={censusRef("props")} name="bench-life">
      <RigidActorBatch signature={`bench:${quality}:${sides[0][1]}:${sides[1][1]}`}>
        {sides.map(([side, club]) => (
          <group key={side}>
            {Array.from({ length: count }, (_, k) => (
              <Seated
                key={k}
                x={side * (-17.45 + k * 1.15)}
                club={club}
                index={side > 0 ? k : k + 2}
                bounce={goalPulse}
              />
            ))}
            {count > 0 && <Coach sim={sim} side={side} club={club} />}
            {quality === "alta" && (
              <>
                {[0, 1, 2].map((k) => (
                  <Runner key={k} club={club} side={side} index={k} />
                ))}
                {[0, 1, 2, 3].map((k) => (
                  <mesh key={k} position={[side * (FIELD_X + 7.15), 0.15, k * 2.8 - 4.2]}>
                    <coneGeometry args={[0.16, 0.3, 8]} />
                    <meshStandardMaterial color="#ff7a1a" roughness={0.85} />
                  </mesh>
                ))}
              </>
            )}
          </group>
        ))}
      </RigidActorBatch>
    </group>
  );
});
