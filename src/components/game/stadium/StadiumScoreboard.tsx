import type React from "react";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FIELD_Z } from "@/game/sim-rules";
import type { SimView } from "@/game/sim-contracts";
import { LED_MESH_GLSL } from "@/game/stadium-led";
import { useReducedMotionRef } from "./crowd-reduced-motion";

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
      toneMapped: false,
    });
    // Readable against a bright sky, without a glare over the stand at night.
    material.color.setScalar(night ? 0.8 : 1.1);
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
  const tick = useRef(0);
  const reducedMotion = useReducedMotionRef();
  useFrame(({ clock }) => {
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
    const celebrating = goalPulse.current > 0.45;
    const homeColor = sim.home.primary;
    const awayColor = sim.away.primary;
    const key = `${sim.home.short}|${homeColor}|${sim.stats.home.goals}|${sim.stats.away.goals}|${sim.away.short}|${awayColor}|${sim.minute()}|${replay}|${homePossession}|${sim.stats.home.shots}|${sim.stats.away.shots}|${celebrating}`;
    if (board.last === key) return;
    board.last = key;
    const ctx = board.canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, board.canvas.width, board.canvas.height);
    const bg = ctx.createLinearGradient(0, 0, 0, board.canvas.height);
    if (celebrating) {
      bg.addColorStop(0, "#3d080d");
      bg.addColorStop(1, "#220407");
    } else if (replay) {
      bg.addColorStop(0, "#5f151b");
      bg.addColorStop(1, "#2f090d");
    } else {
      bg.addColorStop(0, "#0b1a14");
      bg.addColorStop(1, "#050b08");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, board.canvas.width, board.canvas.height);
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
    <group position={[0, Math.max(22, 15.6 + rings * 1.45), -(FIELD_Z + 26)]}>
      <mesh>
        <boxGeometry args={[30, 10, 1]} />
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
