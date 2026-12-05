import { crowdBackdropRing } from "@/game/crowd-backdrop-geometry";
import { crowdBackdropShirt } from "@/game/stadium-visual-calibration";
import { createStadiumTifoGeometry, stadiumTifoLayout } from "@/game/stadium-tifo-geometry";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { bannerTexture, mosaicTexture } from "./textures/tifo";

/**
 * Faixas de torcida organizada e mosaico de cartolinas dos setores atrás
 * dos gols — o que se vê primeiro numa panorâmica de transmissão.
 */
export function Banners({ color, alt, rings }: { color: string; alt: string; rings: number }) {
  const words = ["torcida fiel", "aqui é nosso", "amor eterno", "raça e paixão"];
  const banners = useMemo(
    () =>
      words.map((w, i) => bannerTexture(w, i % 2 === 0 ? color : alt, i % 2 === 0 ? alt : color)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [color, alt],
  );
  const mosaic = useMemo(() => mosaicTexture(color, alt), [color, alt]);
  const tifo = useMemo(() => stadiumTifoLayout(rings, FIELD_X, FIELD_Z), [rings]);
  const tifoGeometry = useMemo(() => createStadiumTifoGeometry(tifo), [tifo]);
  useEffect(() => () => tifoGeometry.dispose(), [tifoGeometry]);

  return (
    <group>
      {/* faixas presas na grade da primeira fila */}
      {banners.map((t, i) =>
        t ? (
          <mesh key={`b${i}`} position={[(i - 1.5) * 26, 2.2, -(FIELD_Z + 6.4)]}>
            <planeGeometry args={[18, 2.2]} />
            <meshStandardMaterial map={t} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
        ) : null,
      )}
      {banners.map((t, i) =>
        t ? (
          <mesh
            key={`bb${i}`}
            position={[(i - 1.5) * 26, 2.2, FIELD_Z + 6.4]}
            rotation={[0, Math.PI, 0]}
          >
            <planeGeometry args={[18, 2.2]} />
            <meshStandardMaterial map={t} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
        ) : null,
      )}
      {/* mosaico atrás de cada gol, ocupando a altura do anel */}
      {mosaic
        ? [-1, 1].map((x) => (
            <mesh
              key={`m${x}`}
              geometry={tifoGeometry}
              position={[x * tifo.centerX, tifo.centerY, 0]}
              rotation={[0, x > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
            >
              <meshStandardMaterial
                map={mosaic}
                roughness={0.95}
                transparent
                alphaTest={0.28}
                opacity={0.92}
                depthWrite={false}
                side={THREE.DoubleSide}
                forceSinglePass
              />
            </mesh>
          ))
        : null}
    </group>
  );
}

/**
 * Massa de torcida para planos abertos. As arquibancadas continuam com degraus
 * físicos e espectadores próximos 3D; esta camada resolve o detalhe que o
 * olho lê à distância em só quatro superfícies, sem milhares de meshes.
 */
function crowdBackdropTexture(homeColor: string, awayColor: string, occupancy: number) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const neutral = ["#c0c2c3", "#3d4c61", "#9b927c", "#5b685f", "#737b85", "#483c38"];
  const skin = ["#e4b991", "#bc825b", "#985d3e", "#633d2c"];
  const hair = ["#27201d", "#4b392b", "#232629", "#71695c"];
  const aisleColumns = new Set([39, 86, 139, 189]);
  let seed = 0x9e3779b9;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  const rows = 20;
  const columns = 224;
  ctx.scale(0.76, 1);
  for (let row = 0; row < rows; row++) {
    const y = 5 + row * 16 + random() * 2;
    for (let col = 0; col < columns; col++) {
      if (random() > occupancy || aisleColumns.has(col)) continue;
      const x = 2 + col * 12 + random() * 2.2;
      const seatY = y + (random() - 0.5) * 3.8;
      ctx.save();
      ctx.translate(x, seatY);
      ctx.scale(random() < 0.5 ? -1 : 1, 1);
      ctx.translate(-4.5, 0);
      const shirt = crowdBackdropShirt(row, col, columns, homeColor, awayColor, neutral);
      // A second deterministic hash controls clothing, so patterns do not
      // move the seat/skin random sequence when other detail is added.
      const clothing = (Math.imul(row + 13, 0x45d9f3b) ^ Math.imul(col + 29, 0x27d4eb2d)) >>> 0;
      const spectator = clothing % 9;
      const height = 7 + random() * 5;
      const shoulder = 6.5 + random() * 2.5;
      // Shoulder slope, neck, arms and occlusion replace the rectangular
      // shirt grid while retaining one batched background draw.
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.moveTo(2, 6);
      ctx.lineTo(-0.5, 8);
      ctx.lineTo(0.7, height + 5);
      ctx.lineTo(shoulder, height + 5);
      ctx.lineTo(shoulder + 1, 8);
      ctx.lineTo(shoulder - 1, 6);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Knitted scarf, zippered warmup coat, ribbed jersey and alternate
      // undershirts make adjacent silhouettes read as individuals.
      if (spectator < 3) {
        ctx.fillStyle = "rgba(225,229,233,0.46)";
        if (spectator === 0) {
          ctx.fillRect(1, 8, shoulder, 1.2);
          ctx.fillRect(1, 10, shoulder, 0.7);
        } else {
          ctx.fillRect(shoulder * 0.48, 6, 0.65, height + 1);
          ctx.fillRect(shoulder * 0.65, 8.5, 1.25, 0.7);
        }
      } else if (spectator < 6) {
        ctx.fillStyle = "rgba(8,13,18,0.36)";
        ctx.fillRect(-1, 7.5, 2.8, 3.4);
        ctx.fillRect(shoulder - 0.6, 7.5, 3, 3.4);
        ctx.fillStyle = "rgba(204,212,216,0.3)";
        ctx.fillRect(0.8, 10.7, 1.5, 0.8);
        ctx.fillRect(shoulder - 1.5, 10.7, 1.4, 0.8);
      } else if (spectator === 6) {
        ctx.fillStyle = clothing & 256 ? homeColor : awayColor;
        ctx.fillRect(1.5, 6, shoulder - 1, 2.3);
        ctx.fillRect(shoulder * 0.65, 7, 1.8, 6);
        ctx.fillStyle = "rgba(235,232,220,0.52)";
        ctx.fillRect(shoulder * 0.65, 11.8, 1.8, 0.7);
      }
      ctx.restore();
      ctx.fillStyle = "rgba(0,0,0,0.20)";
      ctx.fillRect(1, height + 2, shoulder - 1, 3);
      ctx.fillStyle = "rgba(19,20,23,0.17)";
      ctx.fillRect(0.8, 9.5, 1.4, height - 3);
      ctx.fillRect(shoulder - 1.1, 9.5, 1.3, height - 3);
      ctx.fillStyle = "rgba(255,245,225,0.12)";
      ctx.fillRect(1.2, 7, shoulder - 1, 1);
      ctx.fillStyle = skin[Math.floor(random() * skin.length)]!;
      ctx.fillRect(3.2, 4.8, 2.6, 2);
      ctx.beginPath();
      ctx.ellipse(4.5, 3.5, 2.7 + random() * 0.5, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hair[Math.floor(random() * hair.length)]!;
      ctx.beginPath();
      ctx.ellipse(4.5, 2, 3, 1.8, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      if (spectator === 5) {
        ctx.fillStyle = clothing & 512 ? "#343c47" : "#9d9c8f";
        ctx.fillRect(1.7, 1.7, 6, 1.25);
        ctx.fillRect(6.6, 2.9, 1.7, 0.45);
      }
      ctx.fillStyle = "rgba(38,25,19,0.28)";
      ctx.fillRect(3.1, 3.4, 0.72, 0.45);
      ctx.fillRect(5.15, 3.4, 0.72, 0.45);
      if ((row + col) % 7 === 0) {
        ctx.strokeStyle = shirt;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo(-2, 2);
        ctx.lineTo(-1, -2);
        ctx.stroke();
      }
      // cabeças, braços e bandeiras não ficam regulares como um grid de UI
      if (random() > 0.91) {
        ctx.fillStyle = shirt;
        ctx.fillRect(-1, -6 - random() * 12, 1.5, 11 + random() * 8);
        ctx.fillRect(0, -6 - random() * 12, 9, 5);
      }
      ctx.restore();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  // Open runs of seats and a few irregular aisles, with no repeated panels.
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

export function CrowdBackdrop({
  homeColor,
  awayColor,
  rings,
  occupancy = 1,
}: {
  homeColor: string;
  awayColor: string;
  rings: number;
  occupancy?: number;
}) {
  const texture = useMemo(
    () => crowdBackdropTexture(homeColor, awayColor, occupancy),
    [homeColor, awayColor, occupancy],
  );
  const geometry = useMemo(() => crowdBackdropRing(rings), [rings]);
  useEffect(() => () => texture?.dispose(), [texture]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (!texture) return null;
  return (
    <group renderOrder={1}>
      <mesh geometry={geometry}>
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={1}
          depthWrite={false}
          toneMapped
          side={THREE.DoubleSide}
          forceSinglePass
        />
      </mesh>
    </group>
  );
}

/**
 * Bandeirões da torcida: planos com ondulação no vertex shader, espalhados
 * pelas arquibancadas nas cores dos dois clubes.
 */
export function CrowdFlags({
  sim,
  color,
  alt,
  rings,
  count,
  webgl2,
}: {
  color: string;
  alt: string;
  rings: number;
  count: number;
  sim: SimView;
  webgl2: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const uTime = useRef({ value: 0 });
  const uWind = useRef({ value: 0.3 });
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const flags = useMemo(() => {
    const out: { pos: [number, number, number]; rot: number; c: string; s: number }[] = [];
    for (let i = 0; i < count; i++) {
      const behind = i % 2 === 0;
      const ring = 1 + ((i * 3) % Math.max(1, rings - 1));
      const t = ((i * 37) % 100) / 100;
      const y = 3.4 + ring * 1.45;
      if (behind) {
        const zSide = i % 4 < 2 ? -1 : 1;
        out.push({
          pos: [-FIELD_X - 8 + t * (FIELD_X * 2 + 16), y, zSide * (FIELD_Z + 7 + ring * 1.5)],
          rot: zSide > 0 ? Math.PI : 0,
          c: t < 0.45 ? color : alt,
          s: 0.8 + (i % 3) * 0.35,
        });
      } else {
        const xSide = i % 4 < 2 ? -1 : 1;
        out.push({
          pos: [xSide * (FIELD_X + 10 + ring * 1.5), y, -FIELD_Z - 6 + t * (FIELD_Z * 2 + 12)],
          rot: xSide > 0 ? -Math.PI / 2 : Math.PI / 2,
          c: xSide > 0 ? color : alt,
          s: 0.8 + (i % 4) * 0.3,
        });
      }
    }
    return out;
  }, [count, rings, color, alt]);

  const geometry = useMemo(() => new THREE.PlaneGeometry(2.4, 1.5, 12, 6), []);
  const material = useMemo(() => {
    const value = new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0,
      vertexColors: true,
    });
    if (webgl2)
      value.onBeforeCompile = (shader) => {
        shader.uniforms["uTime"] = uTime.current;
        shader.uniforms["uWind"] = uWind.current;
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform float uTime; uniform float uWind;",
          )
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
           float phase = instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.13;
           float wave = sin(uTime * 2.2 + phase + position.x * 3.0) * 0.12
                      + sin(uTime * 3.7 + phase + position.y * 2.0) * 0.05;
           transformed.z += wave * uWind * smoothstep(-1.2, 1.2, position.x);`,
          );
      };
    return value;
  }, [webgl2]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    flags.forEach((flag, index) => {
      dummy.position.set(...flag.pos);
      dummy.rotation.set(0, flag.rot, 0);
      dummy.scale.set(flag.s, flag.s, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      mesh.setColorAt(index, new THREE.Color(flag.c));
    });
    mesh.count = flags.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
  }, [dummy, flags]);

  useFrame(({ clock }) => {
    uTime.current.value = clock.elapsedTime;
    uWind.current.value =
      (0.12 + (sim.wind?.strength01 ?? 0.25) * 1.6) *
      (0.75 + 0.25 * Math.sin(clock.elapsedTime * 0.9));
  });

  if (!count) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, Math.max(1, count)]}
      frustumCulled={false}
    />
  );
}
