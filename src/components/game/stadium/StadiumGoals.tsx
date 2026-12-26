import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { SimView } from "@/game/sim-contracts";
import type { Quality } from "../Stadium3D";
import { censusRef } from "@/game/scene-census";
import { GoalNet } from "./GoalNet";
import { lightNetCords, NET_ALPHA_TEST } from "@/game/goal-net-material";
import { underStands } from "@/game/stand-shade";
import { ktx2, onKtx2Ready } from "@/game/textures/ktx2";
import { goalFrameStrike, loggedFrameStrike, type NetBall } from "@/game/net-dynamics";
import { presentationBall } from "./stadium-ball";
import { StaticBatch } from "./StaticBatch";
import { castOnPitch, OVER_SHADOWS } from "../players/pitch-casters";

let cachedNetTexture: THREE.Texture | null | undefined;

function netTexture() {
  if (cachedNetTexture !== undefined) return cachedNetTexture;
  if (typeof document === "undefined") return (cachedNetTexture = null);
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d");
  if (!ctx) return (cachedNetTexture = null);
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  const step = s / 8;
  for (let i = -8; i <= 16; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step + s, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step - s, s);
    ctx.stroke();
  }
  // nós nos cruzamentos
  ctx.fillStyle = "#ffffff";
  for (let a = 0; a <= 8; a++) {
    for (let b = 0; b <= 8; b++) {
      ctx.beginPath();
      ctx.arc(a * step, b * step, 2.8, 0, 7);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return (cachedNetTexture = tex);
}

function useNetMaterial(repeatX: number, repeatY: number, high: boolean, webgl2: boolean) {
  // WebGPU ignores the cord shader and keeps the standard cut-out net.
  const alphaTest = webgl2 ? NET_ALPHA_TEST : 0.36;
  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: "#f6f9ff",
      emissive: "#dfecfb",
      emissiveIntensity: webgl2 ? 0.015 : high ? 0.045 : 0.028,
      roughness: high ? 0.52 : 0.64,
      metalness: 0,
      transparent: true,
      forceSinglePass: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      opacity: 0.9,
    });
    if (webgl2) {
      lightNetCords(mat);
      underStands(mat);
      // The shader draws the cords: this map stays empty, is never uploaded and
      // only brings its UVs along. No mask is downloaded or painted either.
      mat.alphaMap = new THREE.Texture();
      mat.alphaTest = alphaTest;
      return mat;
    }
    const source = (high ? ktx2("netMask") : null) ?? netTexture();
    const alpha = source ? source.clone() : null;
    if (alpha) {
      alpha.userData["sourceTexture"] = source;
      alpha.repeat.set(repeatX, repeatY);
      alpha.needsUpdate = true;
      mat.alphaMap = alpha;
      mat.alphaTest = alphaTest;
    } else {
      mat.opacity = 0.2;
    }
    return mat;
  }, [repeatX, repeatY, high, webgl2, alphaTest]);
  useEffect(() => {
    if (!high || webgl2) return undefined;
    const refresh = () => {
      const source = ktx2("netMask") ?? netTexture();
      if (!source) return;
      const previous = material.alphaMap;
      if (previous?.userData["sourceTexture"] === source) return;
      const next = source.clone();
      next.userData["sourceTexture"] = source;
      next.repeat.set(repeatX, repeatY);
      next.needsUpdate = true;
      material.alphaMap = next;
      material.alphaTest = alphaTest;
      material.opacity = 0.88;
      previous?.dispose();
      if (Boolean(previous) !== Boolean(next) || previous?.channel !== next.channel) {
        material.needsUpdate = true;
      }
    };
    refresh();
    return onKtx2Ready(refresh);
  }, [material, repeatX, repeatY, high, webgl2, alphaTest]);
  useEffect(
    () => () => {
      // Each net owns its cloned mask; the KTX2/procedural cache retains the source map.
      material.alphaMap?.dispose();
      material.dispose();
    },
    [material],
  );
  return material;
}

export function Goal({
  side,
  quality,
  sim,
  webgl2 = true,
}: {
  side: number;
  quality: Quality;
  sim: SimView;
  webgl2?: boolean;
}) {
  const x = side * FIELD_X;
  const netMaterial = useNetMaterial(1, 1, quality === "alta", webgl2);
  const post = <meshStandardMaterial color="#fdfdfd" roughness={0.22} metalness={0.08} />;
  // trave viva: só o toque real no poste/travessão treme a estrutura e pisca
  const frame = useRef<THREE.Group>(null);
  const flash = useRef<THREE.Mesh>(null);
  const pulse = useRef(0);
  const cool = useRef(0);
  const previous = useRef<NetBall>({ x: 0, z: 0, height: 0, vx: 0, vz: 0 });
  const seen = useRef(sim.eventSeq ?? 0);
  const scene = useThree((state) => state.scene);
  // Posts and bar join the silhouettes of the athletes: the same tint, one shadow
  // per floodlight, and the shake of a struck frame.
  useEffect(
    () =>
      castOnPitch(scene, (shadows) => {
        const at = frame.current?.matrixWorld;
        if (!at) return;
        for (const z of [-3.66, 3.66]) shadows.capsule(at, 0, 0.06, at, 2.44, 0.06, 0, 0, z, z);
        shadows.capsule(at, 2.44, 0.06, at, 2.44, 0.06, 0, 0, -3.66, 3.66);
      }),
    [scene],
  );
  useFrame((_, rawDt) => {
    const g = frame.current;
    const f = flash.current;
    if (!g || !f) return;
    const dt = Math.min(rawDt, 0.05);
    cool.current = Math.max(0, cool.current - dt);
    const b = presentationBall(sim);
    const last = previous.current;
    let strike = 0;
    let contact: NonNullable<SimView["events"]>[number]["contact"];
    if (sim.events && sim.eventSeq !== undefined) {
      const hit = loggedFrameStrike(sim.events, sim.eventSeq, seen.current, side);
      if (hit) strike = 1;
      contact = hit?.contact;
      seen.current = sim.eventSeq;
    } else if (cool.current <= 0) strike = goalFrameStrike(last, b, side, FIELD_X);
    last.x = b.x;
    last.z = b.z;
    last.height = b.height;
    last.vx = b.vx;
    last.vz = b.vz;
    if (strike > 0) {
      pulse.current = strike;
      cool.current = 1.2;
      // The drawn ball trails the match, so the spark goes where the match says.
      const { z, height } = contact ?? b;
      const onBar = contact ? contact.part === "bar" : height > 2.1;
      f.position.set(0, onBar ? 2.44 : height, onBar ? z : (z < 0 ? -1 : 1) * 3.66);
    }
    if (pulse.current > 0) {
      pulse.current = Math.max(0, pulse.current - dt * 2.4);
      const s = pulse.current;
      g.position.x = Math.sin(s * 42) * 0.07 * s;
      g.position.z = Math.sin(s * 35) * 0.06 * s;
      f.visible = true;
      f.scale.setScalar(0.25 + (1 - s) * 0.3);
      (f.material as THREE.MeshBasicMaterial).opacity = 0.5 * s;
    } else if (g.position.x !== 0 || g.position.z !== 0) {
      g.position.x = 0;
      g.position.z = 0;
      f.visible = false;
    }
  });
  return (
    <group position={[x, 0, 0]} ref={censusRef("goal")}>
      <mesh ref={flash} visible={false}>
        <sphereGeometry args={[0.7, 12, 12]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <group ref={frame}>
        {/* All of it over the shadow sheet, which would cut a dark band across the
            foot of the posts, and in one order, so that it costs no other batch. */}
        <StaticBatch
          immutable
          signature={`goal-frame:${side}:${quality}`}
          dress={webgl2 ? underStands : undefined}
        >
          {[-3.66, 3.66].map((z) => (
            <group key={z}>
              <mesh
                position={[0, 1.25, z]}
                castShadow={quality === "alta"}
                renderOrder={OVER_SHADOWS}
              >
                <cylinderGeometry args={[0.06, 0.06, 2.5, 16]} />
                {post}
              </mesh>
              {/* Free-standing pole that holds the back of the net, just outside the
                  cloth and darker than the frame, which alone has to read as goal. */}
              <mesh
                position={[side * 1.95, 1.25, z + Math.sign(z) * 0.06]}
                renderOrder={OVER_SHADOWS}
              >
                <cylinderGeometry args={[0.035, 0.035, 2.5, 8]} />
                <meshStandardMaterial color="#8d949b" roughness={0.5} />
              </mesh>
            </group>
          ))}
          <mesh
            position={[0, 2.44, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            castShadow={quality === "alta"}
            renderOrder={OVER_SHADOWS}
          >
            <cylinderGeometry args={[0.06, 0.06, 7.44, 16]} />
            {post}
          </mesh>
          {/* barras traseiras horizontais */}
          <mesh
            position={[side * 1.9, 0.05, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            renderOrder={OVER_SHADOWS}
          >
            <cylinderGeometry args={[0.04, 0.04, 7.32, 10]} />
            {post}
          </mesh>
        </StaticBatch>
        {/* rede: fundo (com barriga), laterais e teto */}
        <GoalNet side={side} sim={sim} material={netMaterial} quality={quality} lit={!webgl2} />
      </group>
    </group>
  );
}

const CORNER_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [FIELD_X, FIELD_Z],
  [FIELD_X, -FIELD_Z],
  [-FIELD_X, FIELD_Z],
  [-FIELD_X, -FIELD_Z],
];

export function CornerFlags({ sim, webgl2 }: { sim: SimView; webgl2: boolean }) {
  const polesRef = useRef<THREE.InstancedMesh>(null);
  const clothsRef = useRef<THREE.InstancedMesh>(null);
  const uTime = useRef({ value: 0 });
  const uAmp = useRef({ value: 0.16 });
  const uWind = useRef({ value: 0.25 });
  const uYaw = useRef({ value: 0 });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const poleGeometry = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.028, 0.028, 1.5, 6);
    g.translate(0, 0.75, 0);
    return g;
  }, []);
  const clothGeometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.55, 0.35, 8, 3);
    g.translate(0.28, 1.32, 0);
    return g;
  }, []);
  const poleMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f5f5f5" }), []);
  const clubColor = sim.home.primary;
  const motion = `
    float cphase = instanceMatrix[3].x * 0.5 + instanceMatrix[3].z * 0.5;
    float tilt = sin(uTime * 2.4 + cphase) * uWind * 0.035;
    transformed.xy = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * transformed.xy;
    transformed.xz = mat2(cos(uYaw), -sin(uYaw), sin(uYaw), cos(uYaw)) * transformed.xz;
  `;
  const normalMotion = `#include <beginnormal_vertex>
    float normalPhase = instanceMatrix[3].x * 0.5 + instanceMatrix[3].z * 0.5;
    float normalTilt = sin(uTime * 2.4 + normalPhase) * uWind * 0.035;
    objectNormal.xy = mat2(cos(normalTilt), sin(normalTilt), -sin(normalTilt), cos(normalTilt)) * objectNormal.xy;
    objectNormal.xz = mat2(cos(uYaw), -sin(uYaw), sin(uYaw), cos(uYaw)) * objectNormal.xz;
  `;
  useLayoutEffect(() => {
    poleMaterial.customProgramCacheKey = () => `corner-pole-gpu-v6:${webgl2}`;
    if (webgl2) {
      poleMaterial.onBeforeCompile = (shader) => {
        shader.uniforms["uTime"] = uTime.current;
        shader.uniforms["uWind"] = uWind.current;
        shader.uniforms["uYaw"] = uYaw.current;
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform float uTime; uniform float uWind; uniform float uYaw;",
          )
          .replace("#include <beginnormal_vertex>", normalMotion)
          .replace("#include <begin_vertex>", `#include <begin_vertex>\n${motion}`);
      };
      underStands(poleMaterial);
    } else {
      poleMaterial.onBeforeCompile = () => {};
    }
    poleMaterial.needsUpdate = true;
  }, [poleMaterial, webgl2, motion, normalMotion]);
  // tecido compartilhado: ondula no vértice, com fase pela posição no mundo
  // (cada escanteio tremula diferente) e amplitude crescendo para a ponta
  const cloth = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      side: THREE.DoubleSide,
      roughness: 0.8,
    });
    m.customProgramCacheKey = () => `corner-flags-instanced-v6:${webgl2 ? "wave" : "static"}`;
    if (webgl2)
      m.onBeforeCompile = (shader) => {
        shader.uniforms["uTime"] = uTime.current;
        shader.uniforms["uAmp"] = uAmp.current;
        shader.uniforms["uWind"] = uWind.current;
        shader.uniforms["uYaw"] = uYaw.current;
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform float uTime; uniform float uAmp; uniform float uWind; uniform float uYaw; varying vec2 cornerUv;",
          )
          .replace("#include <beginnormal_vertex>", normalMotion)
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
           cornerUv = uv;
           float phase = instanceMatrix[3].x * 0.5 + instanceMatrix[3].z * 0.5;
           transformed.z += sin(uTime * 6.0 + phase + (position.x - 0.005) * 8.0) * uAmp * (position.x - 0.005);
           ${motion}`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec2 cornerUv;")
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>
            float checker = mod(floor(cornerUv.x * 4.0) + floor(cornerUv.y * 2.0), 2.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.9, 0.86), checker * 0.72);`,
          );
      };
    return webgl2 ? underStands(m) : m;
  }, [webgl2, motion, normalMotion]);
  useLayoutEffect(() => {
    cloth.color.set(clubColor);
  }, [cloth, clubColor]);
  useLayoutEffect(() => {
    const poles = polesRef.current;
    const cloths = clothsRef.current;
    if (!poles || !cloths) return;
    poles.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    cloths.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    CORNER_POSITIONS.forEach(([x, z], i) => {
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      cloths.setMatrixAt(i, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    cloths.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    cloths.computeBoundingSphere();
    return () => {
      poles.dispose();
      cloths.dispose();
    };
  }, [dummy, webgl2]);
  useEffect(() => () => poleGeometry.dispose(), [poleGeometry]);
  useEffect(() => () => clothGeometry.dispose(), [clothGeometry]);
  useEffect(() => () => poleMaterial.dispose(), [poleMaterial]);
  useEffect(() => () => cloth.dispose(), [cloth]);
  useFrame(({ clock }) => {
    uTime.current.value = clock.elapsedTime;
    const gust =
      0.75 + 0.25 * Math.sin(clock.elapsedTime * 0.9) + 0.12 * Math.sin(clock.elapsedTime * 2.7);
    const wind = sim.wind?.strength01 ?? 0.25;
    uAmp.current.value = (0.015 + wind * 0.2) * gust;
    uWind.current.value = wind;
    uYaw.current.value = Math.atan2(-(sim.wind?.z ?? 0.55), sim.wind?.x ?? 0.83);
  });
  return (
    <group>
      <instancedMesh
        ref={polesRef}
        args={[poleGeometry, poleMaterial, CORNER_POSITIONS.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={clothsRef}
        args={[clothGeometry, cloth, CORNER_POSITIONS.length]}
        frustumCulled={false}
      />
    </group>
  );
}
