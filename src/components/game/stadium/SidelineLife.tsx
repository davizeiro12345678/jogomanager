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
import { sidelineFigureParts, type SidelineFigure } from "@/game/sideline-figure";
import { FIELD_X, FIELD_Z } from "@/game/sim";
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

/** Placa de substituição do 4º árbitro (entra 7, sai 10). */
function subBoardTexture() {
  if (typeof document === "undefined") return new THREE.Texture();
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 160;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#101114";
  c.fillRect(0, 0, 128, 160);
  c.strokeStyle = "#3a3d42";
  c.lineWidth = 6;
  c.strokeRect(4, 4, 120, 152);
  c.textAlign = "center";
  c.font = "700 52px sans-serif";
  c.fillStyle = "#37d67a";
  c.fillText("7 ▲", 64, 66);
  c.fillStyle = "#ff5a5a";
  c.fillText("10 ▼", 64, 130);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const skinMaterial = () =>
  underStands(
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }),
  );

export const SidelineLife = memo(function SidelineLife({
  goalPulse,
  fixtureKey = DEFAULT_STADIUM_FIXTURE,
}: {
  goalPulse: React.MutableRefObject<number>;
  fixtureKey?: string;
}) {
  const figures = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      for (const z of [-4.2, 0, 4.2]) {
        pushFigure(geos, side * (FIELD_X + 3.6), z, side > 0 ? -Math.PI / 2 : Math.PI / 2, {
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
      [FIELD_X + 2.6, FIELD_Z * 0.55, -Math.PI / 2],
      [-(FIELD_X + 2.6), -FIELD_Z * 0.55, Math.PI / 2],
      [FIELD_X * 0.5, FIELD_Z + 2.6, Math.PI],
      [-FIELD_X * 0.5, -(FIELD_Z + 2.6), 0],
      [-(FIELD_X * 0.55), FIELD_Z + 2.6, Math.PI],
      [FIELD_X * 0.55, -(FIELD_Z + 2.6), 0],
    ];
    for (const [x, z, ry] of spots) {
      pushFigure(geos, x, z, ry, {
        h: 1.42,
        torso: "#d9b21f",
        legs: "#23262b",
        ...person(geos.length),
      });
    }
    // anel de seguranças entre o gramado e a arquibancada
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
      pushFigure(geos, side * (FIELD_X + 6.2), 0, side > 0 ? -Math.PI / 2 : Math.PI / 2, {
        h: 1.8,
        torso: "#d9691e",
        band: "#dfe5dc",
        legs: "#23262b",
        ...person(geos.length),
      });
    }
    // 4º árbitro com a placa, na altura do meio-campo
    pushFigure(geos, 2.2, FIELD_Z + 3.1, Math.PI, { h: 1.78, torso: "#14161a", legs: "#14161a" });
    return mergeFigures(geos);
  }, []);

  const board = useMemo(() => subBoardTexture(), []);
  const cloth = useMemo(() => skinMaterial(), []);
  const flashes = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const flashMesh = flashes.current;
    return () => {
      figures.dispose();
      board.dispose();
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
      {/* placa de substituição na mão do 4º árbitro */}
      <mesh position={[2.2, 1.75, FIELD_Z + 2.85]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.52, 0.65]} />
        <meshBasicMaterial map={board} toneMapped={false} />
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
