// ============================================================================
//  SidelineLife.tsx
//  Vida na lateral do gramado: fotógrafos ajoelhados atrás dos gols (com
//  flashes que disparam sozinhos e enlouquecem no gol), gandulas, seguranças
//  de colete e o 4º árbitro com o placar de substituição.
//
//  Custo: 4 malhas mescladas + 1 instanciada (flashes). Nada é criado por
//  quadro — os flashes reciclam 6 instâncias com envelope de decaimento.
// ============================================================================

import { useFrame } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef } from "react";
import type React from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { censusRef } from "@/game/scene-census";
import { SidelineFlashBatch } from "@/game/sideline-flash-batch";
import { readChange, type ShirtNumber } from "@/game/sideline-change";
import { sidelineFigureParts, type SidelineFigure } from "@/game/sideline-figure";
import { FIELD_X, FIELD_Z } from "@/game/sim";
import type { SimView } from "@/game/sim-contracts";
import { underStands } from "@/game/stand-shade";
import { createStadiumCosmeticRng, DEFAULT_STADIUM_FIXTURE } from "./stadium-cosmetics";

/** Enfileira uma pessoa da beira do campo já orientada e posicionada. */
function pushFigure(
  geos: THREE.BufferGeometry[],
  x: number,
  z: number,
  ry: number,
  options: SidelineFigure,
) {
  for (const part of sidelineFigureParts(options)) geos.push(part.rotateY(ry).translate(x, 0, z));
}

const SKINS = ["#c98f62", "#8d5a3a", "#e2b48c", "#5f3c27", "#b07a4e"] as const;
const HAIR = ["#1d1613", "#3b2516", "#0f0d0c", "#5a3b1f"] as const;
const person = (index: number) => ({
  skin: SKINS[(index * 3 + 1) % SKINS.length]!,
  hair: HAIR[(index * 5 + 2) % HAIR.length]!,
});

function mergeFigures(geos: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(geos, false)!;
  geos.forEach((g) => g.dispose());
  return merged;
}

/** Placa do 4º árbitro: apagada na cintura, acesa no alto durante uma troca. */
function subBoard() {
  const canvas = typeof document === "undefined" ? null : document.createElement("canvas");
  if (canvas) {
    canvas.width = 128;
    canvas.height = 160;
  }
  const texture = canvas ? new THREE.CanvasTexture(canvas) : new THREE.Texture();
  texture.colorSpace = THREE.SRGBColorSpace;
  const c = canvas?.getContext("2d");
  const show = (on?: number, off?: number) => {
    if (!c) return;
    c.fillStyle = "#101114";
    c.fillRect(0, 0, 128, 160);
    c.strokeStyle = "#3a3d42";
    c.lineWidth = 6;
    c.strokeRect(4, 4, 120, 152);
    c.textAlign = "center";
    c.font = "700 52px sans-serif";
    c.fillStyle = "#37d67a";
    if (on !== undefined) c.fillText(`${on} ▲`, 64, 66);
    c.fillStyle = "#ff5a5a";
    if (off !== undefined) c.fillText(`${off} ▼`, 64, 130);
    texture.needsUpdate = true;
  };
  show();
  return { texture, show };
}

/** Seconds the board stays up, and how high it is held at rest and in a change. */
const BOARD_SECONDS = 9;
const BOARD_REST = 1.08;
const BOARD_RAISED = 2.18;

const skinMaterial = () =>
  underStands(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
  );

export const SidelineLife = memo(function SidelineLife({
  sim,
  goalPulse,
  fixtureKey = DEFAULT_STADIUM_FIXTURE,
}: {
  /** Whose substitutions the fourth official announces. */
  sim?: SimView;
  goalPulse: React.MutableRefObject<number>;
  fixtureKey?: string;
}) {
  const figures = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      for (const z of [-4.2, 0, 4.2]) {
        // Figures are modelled looking at -Z: everybody here watches the match.
        pushFigure(geos, side * (FIELD_X + 3.6), z, (side * Math.PI) / 2, {
          h: 1.7,
          torso: "#2b3038",
          legs: "#1d2126",
          kneel: true,
          camera: true,
          ...person(geos.length),
        });
      }
    }
    const spots: [number, number, number][] = [
      [FIELD_X + 2.6, FIELD_Z * 0.55, Math.PI / 2],
      [-(FIELD_X + 2.6), -FIELD_Z * 0.55, -Math.PI / 2],
      [FIELD_X * 0.5, FIELD_Z + 2.6, 0],
      [-FIELD_X * 0.5, -(FIELD_Z + 2.6), Math.PI],
      [-(FIELD_X * 0.55), FIELD_Z + 2.6, 0],
      [FIELD_X * 0.55, -(FIELD_Z + 2.6), Math.PI],
    ];
    for (const [x, z, ry] of spots) {
      pushFigure(geos, x, z, ry, {
        h: 1.42,
        torso: "#d9b21f",
        legs: "#23262b",
        ...person(geos.length),
      });
    }
    // Stewards stand between pitch and terrace, and theirs is the crowd to watch.
    for (let i = 0; i < 6; i++) {
      const t = -0.8 + (i / 5) * 1.6;
      pushFigure(geos, t * FIELD_X, FIELD_Z + 4.4, Math.PI, {
        h: 1.8,
        torso: "#d9691e",
        band: "#dfe5dc",
        legs: "#23262b",
        ...person(geos.length),
      });
      pushFigure(geos, t * FIELD_X, -(FIELD_Z + 4.4), 0, {
        h: 1.8,
        torso: "#d9691e",
        band: "#dfe5dc",
        legs: "#23262b",
        ...person(geos.length),
      });
    }
    for (const side of [-1, 1]) {
      // Beside the lap of the substitutes who warm up right behind the goal.
      pushFigure(geos, side * (FIELD_X + 6.2), 9, side > 0 ? -Math.PI / 2 : Math.PI / 2, {
        h: 1.8,
        torso: "#d9691e",
        band: "#dfe5dc",
        legs: "#23262b",
        ...person(geos.length),
      });
    }
    // 4º árbitro com a placa, na altura do meio-campo
    pushFigure(geos, 2.2, FIELD_Z + 3.1, 0, { h: 1.78, torso: "#14161a", legs: "#14161a" });
    return mergeFigures(geos);
  }, []);

  const board = useMemo(subBoard, []);
  const boardMesh = useRef<THREE.Mesh>(null);
  const roster = useRef<ShirtNumber[]>([]);
  const announced = useRef(0);
  const cloth = useMemo(() => skinMaterial(), []);
  const flashes = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const flashMesh = flashes.current;
    return () => {
      figures.dispose();
      board.texture.dispose();
      cloth.dispose();
      flashMesh?.dispose();
    };
  }, [figures, board, cloth]);
  const flashState = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const rand = createStadiumCosmeticRng(fixtureKey, "sideline-flash", i, 0);
        return {
          x: (i < 3 ? 1 : -1) * (FIELD_X + 3.1),
          z: [-4.2, 0, 4.2][i % 3]!,
          next: rand() * 3,
          heat: 0,
          beat: 0,
        };
      }),
    [fixtureKey],
  );
  const flashBatch = useMemo(() => new SidelineFlashBatch(6), []);
  useFrame((_, rawDt) => {
    const mesh = flashes.current;
    if (!mesh) return;
    const dt = Math.min(rawDt, 0.05);
    if (sim && boardMesh.current) {
      // A replay carries no match log, and its line-up may be an older one.
      const change = sim.events ? readChange(roster.current, sim.players) : null;
      if (change) board.show(change.on, change.off);
      else if (announced.current > 0 && announced.current <= dt) board.show();
      announced.current = change ? BOARD_SECONDS : Math.max(0, announced.current - dt);
      const { position } = boardMesh.current;
      const height = announced.current > 0 ? BOARD_RAISED : BOARD_REST;
      position.y += (height - position.y) * (1 - Math.exp(-dt * 6));
    }
    const frenzy = goalPulse.current > 0.4 ? 5 : 1;
    for (let i = 0; i < flashState.length; i++) {
      const f = flashState[i]!;
      f.next -= dt * frenzy;
      if (f.next <= 0) {
        f.beat += 1;
        const rand = createStadiumCosmeticRng(fixtureKey, "sideline-flash", i, f.beat);
        f.next = 0.4 + rand() * 3.2;
        f.heat = 1;
      }
      f.heat = Math.max(0, f.heat - dt * 9);
    }
    flashBatch.paint(mesh, flashState);
  });

  return (
    <group ref={censusRef("props")} name="sideline-life">
      <mesh geometry={figures} material={cloth} />
      <mesh
        ref={boardMesh}
        userData={{ cinematicDynamic: true }}
        position={[2.2, BOARD_REST, FIELD_Z + 2.82]}
        rotation={[0, Math.PI, 0]}
      >
        <planeGeometry args={[0.52, 0.65]} />
        <meshBasicMaterial map={board.texture} toneMapped={false} />
      </mesh>
      <instancedMesh
        ref={flashes}
        userData={{ cinematicDynamic: true }}
        args={[undefined, undefined, 6]}
        frustumCulled={false}
        visible={false}
      >
        <sphereGeometry args={[0.22, 8, 8]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.9}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
});
