import { ContactShadows, Lightformer } from "@react-three/drei";
import { LightboxEnvironment } from "@/components/game/LightboxEnvironment";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { honourMaterialEnvironment } from "@/game/graphics/material-environment";
import * as THREE from "three";

import { kitFor } from "@/game/kits";
import { WorkerMatchView } from "@/game/live-match";
import {
  athleteAppearanceFromLegacy,
  athleteLookForAppearance,
  BODY_TYPE_FOR_BUILD,
  defaultAthleteAppearance,
  RIG_POSITION_FOR_CAREER,
  type AthleteAppearanceV1,
} from "@/game/player-career/appearance";
import type { Appearance, BodyBuild, PlayerPosition } from "@/game/player-career/types";
import { safeClub } from "@/game/squad";
import type { SimPlayer, TeamSetup } from "@/game/sim";
import { GraphicsBoundary } from "../GraphicsBoundary";
import { PlayerRig } from "./PlayerRig";
import { useT } from "@/i18n/context";
import { fillMessage } from "@/i18n/feature-messages";
import { gamePartMessages } from "@/i18n/game-part-messages";

interface AthleteHeroData {
  seed: string;
  nickname: string;
  clubId: string;
  position: PlayerPosition;
  shirtNumber: number;
  heightCm: number;
  weightKg: number;
  build: BodyBuild;
  appearance: Appearance;
  appearanceV1?: AthleteAppearanceV1 | undefined;
}

interface AthleteHero3DProps {
  athlete: AthleteHeroData;
  className?: string;
}

function team(clubId: string): TeamSetup {
  const club = safeClub(clubId);
  return {
    clubId,
    name: club.name,
    short: club.short,
    primary: club.primary,
    secondary: club.secondary,
    players: [],
    tactics: { formation: "4-3-3", mentality: 2, pressing: 1, width: 1, tempo: 1 },
  };
}

function portraitFixture(
  athlete: Pick<
    AthleteHeroData,
    "seed" | "clubId" | "nickname" | "position" | "shirtNumber" | "heightCm" | "weightKg"
  >,
) {
  const home = team(athlete.clubId);
  const away = team(athlete.clubId === "pal" ? "fla" : "pal");
  const view = new WorkerMatchView(home, away);
  const rigPosition = RIG_POSITION_FOR_CAREER[athlete.position];
  const player: SimPlayer = {
    id: `athlete-portrait-${athlete.seed}`,
    pid: athlete.seed,
    side: "home",
    name: athlete.nickname || "ATLETA",
    number: athlete.shirtNumber,
    pos: rigPosition,
    heightCm: athlete.heightCm,
    weightKg: athlete.weightKg,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    slotX: 0,
    slotZ: 0,
    pace: 80,
    shooting: 80,
    passing: 80,
    defending: 80,
    physical: 80,
    stamina: 100,
    action: null,
    actionT: 0,
    actionDur: 1.5,
    goals: 0,
    assists: 0,
    shots: 0,
    passes: 0,
    tackles: 0,
    saves: 0,
    onSince: 0,
    minutes: 0,
    yellows: 0,
    sentOff: false,
    injuryWeeks: 0,
    interceptions: 0,
    offsides: 0,
    foulsWon: 0,
    pensScored: 0,
    pensMissed: 0,
    xg: 0,
  };
  view.players = [player];
  view.ball.z = 40;
  return { view, player };
}

function appearanceFor(athlete: AthleteHeroData) {
  const role = RIG_POSITION_FOR_CAREER[athlete.position];
  const fallback = defaultAthleteAppearance(athlete.seed, role, BODY_TYPE_FOR_BUILD[athlete.build]);
  const appearance =
    athlete.appearanceV1 ?? athleteAppearanceFromLegacy(athlete.appearance, fallback);
  return athleteLookForAppearance({
    seed: athlete.seed,
    role,
    captain: athlete.shirtNumber === 10,
    appearance,
    heightCm: athlete.heightCm,
    weightKg: athlete.weightKg,
  });
}

function AthletePortraitScene({ athlete }: { athlete: AthleteHeroData }) {
  const {
    seed,
    clubId,
    nickname,
    position,
    shirtNumber,
    heightCm,
    weightKg,
    build,
    appearance: legacyAppearance,
    appearanceV1,
  } = athlete;
  const fixture = useMemo(
    () => portraitFixture({ seed, clubId, nickname, position, shirtNumber, heightCm, weightKg }),
    [seed, clubId, nickname, position, shirtNumber, heightCm, weightKg],
  );
  const appearance = useMemo(
    () =>
      appearanceFor({
        seed,
        clubId,
        nickname,
        position,
        shirtNumber,
        heightCm,
        weightKg,
        build,
        appearance: legacyAppearance,
        appearanceV1,
      }),
    [
      seed,
      clubId,
      nickname,
      position,
      shirtNumber,
      heightCm,
      weightKg,
      build,
      legacyAppearance,
      appearanceV1,
    ],
  );
  const club = safeClub(athlete.clubId);
  const kit = useMemo(
    () => kitFor(club.id, club.primary, club.secondary),
    [club.id, club.primary, club.secondary],
  );
  const pulse = useRef(0);

  return (
    <>
      <color attach="background" args={["#0f1922"]} />
      <fog attach="fog" args={["#0f1922", 5.5, 12]} />
      <hemisphereLight args={["#dfeefa", "#15212a", 0.42]} />
      <directionalLight
        position={[-2.7, 5.2, 3.3]}
        color="#fff4e8"
        intensity={3.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={3}
        shadow-camera-bottom={-1}
        shadow-bias={-0.00018}
        shadow-normalBias={0.018}
        shadow-radius={4}
      />
      <directionalLight position={[2.6, 3.5, -2.8]} color="#9ad0ff" intensity={2.6} />
      <directionalLight position={[3.2, 2.0, 3.4]} color="#c9dff2" intensity={0.58} />
      <LightboxEnvironment>
        <Lightformer
          position={[0, 4.8, 1.2]}
          rotation-x={Math.PI / 2}
          scale={[4.2, 1.3, 1]}
          intensity={1.65}
          color="#f2f7ff"
        />
        <Lightformer
          position={[-2.6, 2.8, 3.6]}
          rotation-y={0.55}
          scale={[4, 3.2, 1]}
          intensity={1.55}
          color="#edf7ff"
        />
        <Lightformer
          position={[3.2, 2.2, -1.8]}
          rotation-y={-Math.PI * 0.65}
          scale={[3.2, 3.2, 1]}
          intensity={1.2}
          color={club.primary}
        />
        <Lightformer
          position={[0, -2.4, 0.5]}
          rotation-x={-Math.PI / 2}
          scale={[5, 5, 1]}
          intensity={0.3}
          color="#224534"
        />
      </LightboxEnvironment>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.008} receiveShadow>
        <circleGeometry args={[2.2, 64]} />
        <meshStandardMaterial color="#182630" roughness={0.78} metalness={0.08} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.006}>
        <ringGeometry args={[1.55, 1.59, 64]} />
        <meshBasicMaterial color={club.primary} transparent opacity={0.35} />
      </mesh>
      <ContactShadows
        position={[0, 0.003, 0]}
        opacity={0.32}
        scale={3.2}
        blur={3.1}
        far={1.2}
        resolution={256}
        frames={1}
        color="#050b10"
      />
      <PlayerRig
        player={fixture.player}
        sim={fixture.view}
        kit={kit}
        goalPulse={pulse}
        quality="alta"
        portrait
        clothPhysics
        respectVisualSettings={false}
        lookOverride={appearance}
        previewClip="idle"
      />
    </>
  );
}

function PortraitCamera() {
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  useEffect(() => honourMaterialEnvironment(scene), [scene]);
  useLayoutEffect(() => {
    camera.position.set(1.35, 1.28, 4.25);
    camera.lookAt(0, 1.02, 0);
    camera.updateProjectionMatrix();
  }, [camera]);
  return null;
}

export function AthleteHero3D({ athlete, className }: AthleteHero3DProps) {
  const words = gamePartMessages(useT().lang);
  return (
    <div
      className={className}
      aria-label={fillMessage(words.athleteModel, { name: athlete.nickname || words.athlete })}
    >
      <GraphicsBoundary>
        <Canvas
          camera={{ position: [1.5, 1.4, 3.15], fov: 30 }}
          dpr={[1, 1.5]}
          shadows={{ type: THREE.PCFShadowMap }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 0.94;
          }}
          fallback={<p className="athlete-preview-fallback">{words.athleteUnavailable}</p>}
        >
          <PortraitCamera />
          <AthletePortraitScene athlete={athlete} />
        </Canvas>
      </GraphicsBoundary>
    </div>
  );
}
