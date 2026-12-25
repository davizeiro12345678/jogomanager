import type React from "react";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FIELD_Z } from "@/game/sim-rules";
import type { SimView, TeamSetup } from "@/game/sim-contracts";
import { LED_MESH_GLSL } from "@/game/stadium-led";
import { crowdSceneState } from "./crowd-reaction-context";
import { useReducedMotionRef } from "./crowd-reduced-motion";
import { light } from "./textures/tifo";

const PANEL = "#0a130f";
/** A black club on a black panel shows its second colour instead. */
const screenInk = ({ primary, secondary }: TeamSetup) =>
  light(new THREE.Color(primary)) < 0.02 ? secondary : primary;

export function Scoreboard({
  sim,
  replay,
  goalPulse,
  rings = 0,
  night = false,
}: {
  sim: SimView;
  replay: boolean;
  goalPulse: React.MutableRefObject<number>;
  /** Size of the ground: tall stands and their roof used to cut the score in half. */
  rings?: number;
  night?: boolean;
}) {
  const board = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 320;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return { canvas, texture, last: "" };
  }, []);
  const goalFlash = useMemo(() => ({ value: 0 }), []);
  const panelMaterial = useMemo(() => {
    const material = new THREE.MeshBasicMaterial({
      map: board?.texture ?? null,
    });
    // Readable against a bright sky, without a glare over the stand at night.
    material.color.setScalar(night ? 1 : 1.4);
    material.customProgramCacheKey = () => "scoreboard-goal-tint-v7";
    material.onBeforeCompile = (shader) => {
      shader.uniforms["goalFlash"] = goalFlash;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nuniform float goalFlash;${LED_MESH_GLSL}`)
        .replace(
          "#include <opaque_fragment>",
          `
          outgoingLight += vec3(0.18, 0.06, 0.015) * goalFlash;
          #ifdef USE_MAP
          outgoingLight *= ledMesh(vMapUv * vec2(292.0, 91.0));
          #endif
          #include <opaque_fragment>`,
        );
    };
    return material;
  }, [board, goalFlash, night]);
  useEffect(() => () => panelMaterial.dispose(), [panelMaterial]);
  // Above the front edge of the roof, on two masts that stand behind the stand.
  const height = Math.max(22, 19 + rings * 1.45);
  const cabinet = useMemo(() => {
    const parts = [new THREE.BoxGeometry(30, 10, 1)];
    for (const x of [-9, 9])
      parts.push(new THREE.BoxGeometry(0.9, height - 4, 0.9).translate(x, -height / 2 - 2, -0.95));
    const merged = mergeGeometries(parts);
    parts.forEach((part) => part.dispose());
    return merged;
  }, [height]);
  useEffect(() => () => cabinet.dispose(), [cabinet]);
  const tick = useRef(0);
  const scored = useRef({ side: "home" as "home" | "away", home: 0, away: 0 });
  const homeColor = useMemo(() => screenInk(sim.home), [sim.home]);
  const awayColor = useMemo(() => screenInk(sim.away), [sim.away]);
  const reducedMotion = useReducedMotionRef();
  useFrame(({ clock, scene }) => {
    // One slow breath a second: anything near three flashes is a health risk.
    const breath = reducedMotion.current ? 0 : Math.sin(clock.elapsedTime * Math.PI * 2);
    goalFlash.value = Math.max(0, goalPulse.current) * (0.5 + 0.5 * breath);
    if (!board || ++tick.current % 12 !== 0) return;
    const possessionTotal = sim.stats.home.possessionTicks + sim.stats.away.possessionTicks;
    const homePossession =
      possessionTotal > 0
        ? Math.round((sim.stats.home.possessionTicks / possessionTotal) * 100)
        : 50;
    // Rasterize only celebration transitions; the oscillation is a GPU uniform.
    const crowd = crowdSceneState(scene)?.reaction.current;
    const celebrating =
      goalPulse.current > 0.45 || (crowd?.mood === "erupt" && crowd.intensity > 0.3);
    const last = scored.current;
    const { home, away } = sim.stats;
    // A replay winds the score back; only a goal names a scorer.
    if (home.goals > last.home) last.side = "home";
    else if (away.goals > last.away) last.side = "away";
    last.home = home.goals;
    last.away = away.goals;
    const key = `${sim.home.short}|${homeColor}|${sim.stats.home.goals}|${sim.stats.away.goals}|${sim.away.short}|${awayColor}|${sim.minute()}|${replay}|${homePossession}|${sim.stats.home.shots}|${sim.stats.away.shots}|${celebrating}`;
    if (board.last === key) return;
    board.last = key;
    const ctx = board.canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, board.canvas.width, board.canvas.height);
    ctx.fillStyle = PANEL;
    ctx.fillRect(0, 0, board.canvas.width, board.canvas.height);
    if (celebrating || replay) {
      // The night belongs to whoever scored: a wash of that club's colour, thin
      // enough on a light one for the white numbers to stand out.
      const wash = last.side === "home" ? homeColor : awayColor;
      ctx.fillStyle = wash;
      ctx.globalAlpha = 0.5 - 0.42 * light(new THREE.Color(wash));
      ctx.fillRect(0, 0, board.canvas.width, board.canvas.height);
      ctx.globalAlpha = 1;
    }
    // Club-colored LED bezel strips along left/right and top/bottom split
    ctx.fillStyle = homeColor;
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, board.canvas.height - 10, 512, 10);
    ctx.fillRect(0, 0, 12, board.canvas.height);
    ctx.fillStyle = awayColor;
    ctx.fillRect(512, 0, 512, 10);
    ctx.fillRect(512, board.canvas.height - 10, 512, 10);
    ctx.fillRect(board.canvas.width - 12, 0, 12, board.canvas.height);

    // Status pill (AO VIVO / REPLAY)
    ctx.fillStyle = replay ? "rgba(255,92,108,0.22)" : "rgba(37,231,127,0.16)";
    ctx.beginPath();
    ctx.roundRect(36, 28, 174, 40, 20);
    ctx.fill();
    ctx.strokeStyle = replay ? "#ff8a95" : "#25e77f";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 22px sans-serif";
    ctx.fillStyle = replay ? "#ffb3ba" : "#39f18b";
    ctx.fillText(replay ? "● REPLAY" : "● AO VIVO", 123, 49);

    // Crisp match-clock pill
    const clockText = `${sim.minute()}'`;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.roundRect(872, 26, 116, 44, 22);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.34)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#f4fbf7";
    ctx.font = "700 26px sans-serif";
    ctx.fillText(clockText, 930, 49);

    ctx.textAlign = "center";
    ctx.font = "700 92px sans-serif";
    ctx.fillStyle = "#eafff2";
    ctx.fillText(
      `${sim.home.short}  ${sim.stats.home.goals} — ${sim.stats.away.goals}  ${sim.away.short}`,
      512,
      138,
    );
    ctx.font = "700 30px sans-serif";
    if (celebrating) {
      ctx.fillStyle = "#ffd76a";
      ctx.font = "800 44px sans-serif";
      ctx.fillText("★ GOOOL! ★", 512, 232);
      ctx.font = "700 30px sans-serif";
    } else {
      ctx.fillStyle = replay ? "#ffd2d5" : "#ffd76a";
      ctx.fillText(
        `${homePossession}% POSSE  ·  ${sim.stats.home.shots}–${sim.stats.away.shots} CHUTES`,
        512,
        232,
      );
    }
    ctx.fillStyle = homeColor;
    ctx.fillRect(42, 272, 940 * (homePossession / 100), 12);
    ctx.fillStyle = awayColor;
    ctx.fillRect(42 + 940 * (homePossession / 100), 272, 940 * (1 - homePossession / 100), 12);
    board.texture.needsUpdate = true;
  });
  useEffect(() => () => board?.texture.dispose(), [board]);
  return (
    <group position={[0, height, -(FIELD_Z + 26)]}>
      <mesh geometry={cabinet}>
        <meshStandardMaterial color="#0b0e12" roughness={0.55} metalness={0.25} />
      </mesh>
      {/* O placar DOM concentra os dados. O painel físico continua emissivo,
          sem gerar atlas de fonte/worker dentro do caminho crítico da partida. */}
      {board ? (
        <mesh position={[0, 0, 0.52]} userData={{ cinematicDynamic: true }}>
          <planeGeometry args={[29.2, 9.1]} />
          <primitive object={panelMaterial} attach="material" />
        </mesh>
      ) : null}
    </group>
  );
}
