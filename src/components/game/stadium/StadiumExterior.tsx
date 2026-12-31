// ============================================================================
//  StadiumExterior.tsx
//  Entorno do estádio à noite: tigela iluminada, anel de LED na cor do clube,
//  4 refletores, ônibus da delegação chegando e torcedores indo às catracas.
//
//  Usado como beat 0 da cerimônia pré-jogo. Tudo estático e mesclado, exceto
//  ônibus (1 grupo) e torcedores (1 InstancedMesh).
// ============================================================================

import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { sidelineFigureParts } from "@/game/sideline-figure";
import type { ClubColors } from "./ClubIdentity";

function paint(g: THREE.BufferGeometry, c: string, emissive = 0): THREE.BufferGeometry {
  const tmp = new THREE.Color(c);
  const n = g.getAttribute("position").count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tmp.toArray(colors, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  if (emissive > 0) {
    const e = new Float32Array(n);
    e.fill(emissive);
    g.setAttribute("emissive", new THREE.BufferAttribute(e, 1));
  }
  return g;
}

/** Torcedores caminhando até os portões: instância única, vai-e-vem em loop. */
const Fans = memo(function Fans({ club, count = 60 }: { club: ClubColors; count?: number }) {
  const geometry = useMemo(
    () =>
      mergeGeometries(
        sidelineFigureParts({
          h: 1.76,
          torso: "#ffffff",
          legs: "#3c4756",
        }),
        false,
      )!,
    [],
  );
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, k) => ({
        lane: (k % 5) - 2,
        speed: 0.5 + ((k * 37) % 10) / 14,
        offset: ((k * 61) % 100) / 100,
        hue: [club.primary, "#f4f4ea", club.secondary, "#e8b93c", "#88a2bd"][
          (k * 13 + Math.floor(k / 5) * 3) % 5
        ]!,
      })),
    [count, club.primary, club.secondary],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const color = new THREE.Color();
    seeds.forEach((seed, index) => m.setColorAt(index, color.set(seed.hue)));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [seeds]);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    for (let k = 0; k < seeds.length; k++) {
      const s = seeds[k]!;
      const p = (s.offset + t * s.speed * 0.03) % 1;
      dummy.position.set(
        s.lane * 7 + Math.sin(k * 2.3) * (1.85 - p),
        0.035 + Math.abs(Math.sin(t * 6 + k)) * 0.045,
        s.lane < 0 ? 36 - p * 11 : 35 - p * 19,
      );
      dummy.rotation.set(0, Math.sin(k) * 0.11, Math.sin(t * 5 + k) * 0.034);
      dummy.scale.setScalar(0.89 + (k % 6) * 0.035);
      dummy.updateMatrix();
      m.setMatrixAt(k, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial vertexColors roughness={0.9} />
    </instancedMesh>
  );
});

/** Ônibus da delegação estacionando em frente ao portão principal. */
function TeamBus({ club }: { club: ClubColors }) {
  const g = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) =>
      parts.push(paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c));
    box(10, 2.34, 2.55, 0, 1.51, 0, club.secondary);
    box(9.98, 0.24, 2.58, 0, 0.49, 0, club.primary);
    box(9.94, 0.15, 2.58, 0, 1.23, 0, club.primary);
    box(9.98, 1.13, 2.59, 0, 1.99, 0, "#101e30");
    box(5.6, 0.18, 1.55, -0.9, 2.76, 0, "#8d9faf");
    box(0.05, 1.34, 2.35, 5, 1.91, 0, "#26465a");
    box(0.05, 0.28, 1.55, 5, 0.64, 0, "#151e29");
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const x = -4.3 + i * 1.065;
        box(0.96, 0.81, 0.045, x, 1.97, 1.3 * sign, i === 8 ? "#47617b" : "#554e43");
        box(0.94, 0.34, 0.05, x, 2.2, 1.305 * sign, i === 8 ? "#87afc9" : "#ffe5ac");
      }
      for (const x of [-3.35, 3.35])
        for (const hub of [false, true]) {
          const r = hub ? 0.24 : 0.46;
          parts.push(
            paint(
              new THREE.CylinderGeometry(r, r, 0.22, 14)
                .rotateX(Math.PI / 2)
                .translate(x, 0.49, (hub ? 1.31 : 1.28) * sign),
              hub ? "#aab9ca" : "#10141a",
            ),
          );
        }
      box(0.08, 0.2, 0.4, 5, 0.79, sign * 0.95, "#fff5dd");
      box(0.12, 0.35, 0.08, -4.96, 0.82, sign * 1.27, "#fa4030");
    }
    return mergeGeometries(parts, false)!;
  }, [club.primary, club.secondary]);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const t = Math.min(1, clock.elapsedTime / 6);
    const e = 1 - Math.pow(1 - t, 3);
    g.current.position.x = -24 + e * 17;
  });
  return (
    <mesh ref={g} geometry={geometry} position={[-24, 0, 21.9]}>
      <meshStandardMaterial vertexColors roughness={0.42} metalness={0.12} />
    </mesh>
  );
}

export const StadiumExterior = memo(function StadiumExterior({
  club,
  night = true,
}: {
  club: ClubColors;
  night?: boolean;
}) {
  const shell = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, c: string) => {
      g.translate(x, y, z);
      geos.push(paint(g, c));
    };
    // tigela do estádio: anel externo + cobertura
    const bowl = new THREE.CylinderGeometry(30, 33, 12, 40, 1, true);
    bowl.translate(0, 6, -18);
    geos.push(paint(bowl, night ? "#46617b" : "#52637d"));
    const roof = new THREE.CylinderGeometry(24, 30, 1.4, 40, 1, true);
    roof.translate(0, 12.4, -18);
    geos.push(paint(roof, "#0e141d"));
    // brilho do gramado vazando por cima
    const glow = new THREE.CylinderGeometry(23.5, 23.5, 0.4, 40, 1, true);
    glow.translate(0, 11.9, -18);
    geos.push(paint(glow, "#eaf6ff"));
    // portões
    for (let k = -2; k <= 2; k++) {
      put(new THREE.BoxGeometry(4, 3.4, 2.2), k * 7, 1.7, 14.5, "#283546");
      put(new THREE.BoxGeometry(4.5, 0.48, 3), k * 7, 3.7, 14.5, club.primary);
    }
    // praça + rua
    put(new THREE.BoxGeometry(90, 0.2, 60), 0, -0.1, 8, night ? "#44526b" : "#5d7086");
    put(new THREE.BoxGeometry(90, 0.22, 7), 0, -0.09, 22, "#243247");
    return mergeGeometries(geos, false)!;
  }, [club.primary, night]);

  // Keep the gates, clerestory and strips in one unlit batch. Their
  // visibility is independent of the light rig used by the next shot.
  const lights = useMemo(() => {
    const panels: THREE.BufferGeometry[] = [];
    const panel = (
      w: number,
      h: number,
      x: number,
      y: number,
      z: number,
      tint: string,
      angle = 0,
    ) => panels.push(paint(new THREE.PlaneGeometry(w, h).rotateY(angle).translate(x, y, z), tint));
    for (let i = -18; i <= 18; i++) {
      const a = (i * Math.PI) / 40;
      const x = Math.sin(a),
        z = Math.cos(a);
      panel(2.35, 1.65, x * 31.23, 9.1, z * 31.23 - 18, "#162a42", a);
      for (let j = -1; j <= 1; j++) {
        const offset = j * 0.723;
        panel(
          0.63,
          1.26,
          x * 31.28 + offset * z,
          9.1,
          z * 31.28 - 18 - offset * x,
          (i * 3 + j) % 5 === 0 ? "#6f879d" : i % 3 === 0 ? "#fff2cd" : "#c3e0fa",
          a,
        );
      }
      panel(2.56, 0.114, x * 31.6, 7.89, z * 31.6 - 18, "#d4efff", a);
      panel(2.48, 0.18, x * 30.46, 11.76, z * 30.46 - 18, "#d9f1ff", a);
      panel(0.145, 3.35, x * 32.43, 5.85, z * 32.43 - 18, i % 2 === 0 ? "#7499b8" : "#3c5775", a);
    }
    for (let i = -2; i <= 2; i++) {
      panel(4.4, 0.12, i * 7, 3.44, 16.04, "#ffefd1");
      for (let j = -1; j <= 1; j++) {
        panel(1.04, 2.68, i * 7 + j * 1.16, 1.4, 15.65, "#f3cc91");
        panel(0.93, 1.55, i * 7 + j * 1.16, 0.82, 15.68, "#966b49");
      }
    }
    for (const x of [-30, 30])
      for (const z of [-38, 2]) {
        for (let i = -3; i <= 3; i++)
          for (let j = -1; j <= 1; j++) {
            panel(0.67, 0.62, x + i * 0.815, 26.5 + 0.79 * j, z + 0.39, "#f8fcff");
          }
      }
    // Road markings and the distant city share the facade draw.
    for (let k = -13; k <= 13; k++) {
      const h = 4 + ((k * k * 19 + Math.abs(k) * 11) % 14);
      panel(7.94, h, k * 8, h / 2, -56, k % 2 ? "#162135" : "#20324a");
      for (let floor = 2; floor < h - 0.8; floor += 2.1)
        for (let i = 0; i < 5; i++) {
          if ((i * 13 + k + Math.floor(floor)) % 3 === 0) continue;
          panel(0.57, 0.48, k * 8 + (i - 2) * 1.32, floor, -55.8, i % 3 ? "#7695a6" : "#d9b98a");
        }
    }
    for (let k = -10; k <= 10; k++)
      panels.push(
        paint(
          new THREE.PlaneGeometry(2.1, 0.14).rotateX(-Math.PI / 2).translate(k * 4, 0.034, 24.5),
          "#8997ac",
        ),
      );
    return mergeGeometries(panels, false)!;
  }, []);
  const marquee = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#0a1a2c";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = club.primary;
    ctx.fillRect(0, 0, canvas.width, 12);
    ctx.fillRect(0, 148, canvas.width, 12);
    ctx.font = "900 95px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff5db";
    ctx.fillText(club.name.toUpperCase() || club.short, 512, 78, 952);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, [club.name, club.short, club.primary]);
  useEffect(() => () => marquee.dispose(), [marquee]);

  const pylons = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (const [x, z] of [
      [-30, -38],
      [30, -38],
      [-30, 2],
      [30, 2],
    ] as const) {
      const post = new THREE.BoxGeometry(1.1, 26, 1.1);
      post.translate(x, 13, z);
      geos.push(paint(post, "#232b38"));
      const head = new THREE.BoxGeometry(6, 2.6, 0.7);
      head.translate(x, 26.5, z);
      geos.push(paint(head, "#314661"));
    }
    return mergeGeometries(geos, false)!;
  }, []);

  const cloth = useMemo(
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    [],
  );

  return (
    <group name="stadium-exterior">
      <mesh geometry={shell} material={cloth} />
      <mesh geometry={pylons} material={cloth} />
      <mesh geometry={lights}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      {/* anel de LED na cor do clube */}
      <mesh position={[0, 12.4, -18]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[29.94, 0.32, 8, 64]} />
        <meshBasicMaterial color={club.primary} />
      </mesh>
      {/* fachos dos refletores */}
      {(
        [
          [-30, -38],
          [30, -38],
          [-30, 2],
          [30, 2],
        ] as Array<[number, number]>
      ).map(([x, z], k) => (
        <mesh key={k} position={[x, 20, z]} rotation={[0.35, 0, x > 0 ? -0.3 : 0.3]}>
          <coneGeometry args={[4.5, 14, 12, 1, true]} />
          <meshBasicMaterial
            color="#dcebff"
            transparent
            opacity={0.1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
      <TeamBus club={club} />
      <Fans club={club} />
      {/* letreiro do jogo */}
      <mesh position={[0, 5.96, 15.35]}>
        <planeGeometry args={[12.8, 2]} />
        <meshBasicMaterial map={marquee} toneMapped={false} />
      </mesh>
    </group>
  );
});
