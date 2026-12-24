/** Match ball mesh, bounce deformation and contact shadow. */
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { censusRef } from "@/game/scene-census";
import { footballTextures, seamRelief } from "./textures/ball";
import { dimUnderStands } from "@/game/stand-shade";
import { ktx2, needsKtx2ProceduralFallback, onKtx2Ready } from "@/game/textures/ktx2";
import { BallResponse } from "@/game/ball-response";
import type { SimView } from "@/game/sim-contracts";
import type { Quality } from "../Stadium3D";
import {
  ballGroundImpact,
  ballHorizontalBlend,
  ballShadowAppearance,
  ballWaterSpray,
  presentationBall,
  rotatePresentationBall,
} from "./stadium-ball";
import { castOnPitch, OVER_SHADOWS } from "../players/pitch-shadows";
import { softShadowTexture } from "../players/soft-shadow";

function constantBallMap(
  bytes: [number, number, number, number],
  name: string,
  colorSpace: THREE.ColorSpace = THREE.NoColorSpace,
) {
  const texture = new THREE.DataTexture(new Uint8Array(bytes), 1, 1);
  texture.name = name;
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const NEUTRAL_BALL_ALBEDO = constantBallMap(
  [220, 224, 228, 255],
  "ball-neutral-albedo",
  THREE.SRGBColorSpace,
);
const NEUTRAL_BALL_RELIEF = constantBallMap([180, 180, 180, 255], "ball-neutral-relief");
const NEUTRAL_BALL_ROUGH = constantBallMap([185, 185, 185, 255], "ball-neutral-rough");

let cachedSprayTexture: THREE.DataTexture | null = null;
function ballSprayTexture(): THREE.DataTexture {
  if (cachedSprayTexture) return cachedSprayTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const dy = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1;
      const r = Math.hypot(dx, dy);
      const droplet = Math.exp(-(dx * dx * 8 + dy * dy * 3));
      const mist = Math.exp(-(dx * dx + dy * dy) * 3) * 0.2;
      const alpha = Math.round(
        Math.min(1, (droplet + mist) * (1 - THREE.MathUtils.smoothstep(r, 0.82, 1))) * 255,
      );
      const i = (y * size + x) * 4;
      data[i] = 215;
      data[i + 1] = 236;
      data[i + 2] = 255;
      data[i + 3] = alpha;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return (cachedSprayTexture = tex);
}

function resolveBallTextures(high: boolean) {
  if (!high) return footballTextures();
  const map = ktx2("ballAlbedo");
  const bumpMap = ktx2("ballRelief");
  const roughnessMap = ktx2("ballRough");
  const fallback =
    (!map && needsKtx2ProceduralFallback("ballAlbedo")) ||
    (!bumpMap && needsKtx2ProceduralFallback("ballRelief")) ||
    (!roughnessMap && needsKtx2ProceduralFallback("ballRough"))
      ? footballTextures()
      : null;
  return {
    map:
      map ??
      (needsKtx2ProceduralFallback("ballAlbedo") ? (fallback?.map ?? null) : NEUTRAL_BALL_ALBEDO),
    bumpMap:
      bumpMap ??
      (needsKtx2ProceduralFallback("ballRelief")
        ? (fallback?.bumpMap ?? null)
        : NEUTRAL_BALL_RELIEF),
    roughnessMap:
      roughnessMap ??
      (needsKtx2ProceduralFallback("ballRough")
        ? (fallback?.roughnessMap ?? null)
        : NEUTRAL_BALL_ROUGH),
  };
}

export function Ball({
  sim,
  quality,
  hiVis = false,
  wet = 0,
  night = false,
}: {
  sim: SimView;
  quality: Quality;
  hiVis?: boolean;
  wet?: number;
  night?: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const puff = useRef<THREE.InstancedMesh>(null);
  const matRef = useRef<THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial>(null);
  const spray = useRef(0);
  const sprayState = useMemo(
    () => ({
      origin: new THREE.Vector3(),
      direction: 0,
      speed: 0,
      age: 1,
      sprite: new THREE.Object3D(),
    }),
    [],
  );
  const high = quality === "alta";
  const textures = useMemo(() => resolveBallTextures(high), [high]);
  useEffect(() => {
    if (!high) return undefined;
    const refresh = () => {
      const mat = matRef.current;
      if (!mat) return;
      const next = resolveBallTextures(true);
      if (!next) return;
      const swap = (
        slot: "map" | "bumpMap" | "roughnessMap" | "emissiveMap",
        tex: THREE.Texture | null,
      ) => {
        const prev = mat[slot];
        if (prev === tex) return;
        mat[slot] = tex;
        if (Boolean(prev) !== Boolean(tex) || prev?.channel !== tex?.channel) {
          mat.needsUpdate = true;
        }
      };
      swap("map", next.map);
      swap("emissiveMap", night ? next.map : null);
      swap("bumpMap", next.bumpMap);
      swap("roughnessMap", next.roughnessMap);
    };
    refresh();
    return onKtx2Ready(refresh);
  }, [high, night]);
  const sprayTexture = useMemo(ballSprayTexture, []);
  const shadowTexture = useMemo(softShadowTexture, []);
  const response = useMemo(() => new BallResponse(), []);
  const previous = useRef<{
    x: number;
    z: number;
    height: number;
    vx: number;
    vz: number;
    vy: number;
  } | null>(null);
  const axis = useMemo(() => new THREE.Vector3(), []);
  const squashAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const orientation = useMemo(() => new THREE.Quaternion(), []);
  const worldScale = useMemo(() => new THREE.Vector3(), []);
  const blendOpts = useMemo(
    () => ({ hasVisualBall: false, isHeld: false, discontinuity: false }),
    [],
  );
  const shadowOut = useMemo(() => ({ scale: 1, opacity: 0.42 }), []);
  const scene = useThree((state) => state.scene);
  // The pitch silhouettes ask for the ball while they are on; then the blob rests.
  const silhouette = useRef(false);
  useEffect(
    () =>
      castOnPitch(scene, (shadows) => {
        const at = ref.current?.matrixWorld;
        silhouette.current = true;
        if (at) shadows.capsule(at, 0, 0.12, at, 0, 0.12);
      }),
    [scene],
  );
  useEffect(() => {
    puff.current?.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }, []);
  useFrame(({ camera }, dt) => {
    const m = ref.current;
    if (!m) return;
    const visualBall = presentationBall(sim);
    const delta = Math.min(Math.max(0, dt), 0.05);
    const snap =
      !previous.current || Math.hypot(visualBall.x - m.position.x, visualBall.z - m.position.z) > 4;
    blendOpts.hasVisualBall = sim.visualBall != null;
    blendOpts.isHeld = sim.ball.holder != null;
    blendOpts.discontinuity = snap;
    const blend = ballHorizontalBlend(delta, blendOpts);
    const dx = (visualBall.x - m.position.x) * blend;
    const dz = (visualBall.z - m.position.z) * blend;
    m.position.x += dx;
    m.position.z += dz;
    // The simulation exposes height of the centre, including the ball radius.
    const dy = Math.max(0.12, visualBall.height) - m.position.y;
    m.position.y += dy;
    const prior = previous.current;
    const verticalVelocity =
      sim.visualBall?.vy ?? (prior && delta > 0 ? (visualBall.height - prior.height) / delta : 0);
    const impact =
      prior && !snap ? ballGroundImpact(prior.vy, verticalVelocity, visualBall.height) : 0;
    const kick =
      prior && !snap ? Math.hypot(visualBall.vx - prior.vx, visualBall.vz - prior.vz) : 0;
    if (prior && !snap) {
      if (impact > 0) {
        response.impact(impact);
        squashAxis.set(0, 1, 0);
      } else if (kick > 3.5) {
        response.impact(kick);
        squashAxis.set(visualBall.vx - prior.vx, 0, visualBall.vz - prior.vz).normalize();
      }
    }
    rotatePresentationBall(m, axis, visualBall, sim.visualBall?.spin ?? 0, delta, snap, dx, dz, dy);
    const scale = response.step(delta);
    // Convert the collision normal to mesh-local coordinates so spin does not
    // rotate the flattening plane away from the foot or the ground.
    orientation.copy(m.quaternion).invert();
    worldScale.copy(squashAxis).applyQuaternion(orientation);
    m.scale.set(
      scale.radial + (scale.axial - scale.radial) * worldScale.x ** 2,
      scale.radial + (scale.axial - scale.radial) * worldScale.y ** 2,
      scale.radial + (scale.axial - scale.radial) * worldScale.z ** 2,
    );
    if (!previous.current)
      previous.current = {
        x: visualBall.x,
        z: visualBall.z,
        height: visualBall.height,
        vx: visualBall.vx,
        vz: visualBall.vz,
        vy: verticalVelocity,
      };
    else {
      previous.current.x = visualBall.x;
      previous.current.z = visualBall.z;
      previous.current.height = visualBall.height;
      previous.current.vx = visualBall.vx;
      previous.current.vz = visualBall.vz;
      previous.current.vy = verticalVelocity;
    }
    const s = shadow.current;
    if (s) {
      s.visible = !silhouette.current;
      silhouette.current = false;
      s.position.set(m.position.x, 0.018, m.position.z);
      const appearance = ballShadowAppearance(visualBall.height, shadowOut);
      s.scale.setScalar(appearance.scale);
      (s.material as THREE.MeshBasicMaterial).opacity = appearance.opacity;
    }
    // One draw for twelve water streaks. Retain the impact origin instead of
    // attaching a growing horizontal ring to the already moving ball.
    const p = puff.current;
    if (p) {
      sprayState.age += delta;
      const speed = Math.hypot(visualBall.vx, visualBall.vz);
      const skid = !snap && visualBall.height < 0.19 && speed > 10 && sprayState.age > 0.3;
      const trigger = ballWaterSpray(
        Math.max(impact, kick > 3.5 ? kick * 0.7 : skid ? 2.5 : 0),
        wet,
      );
      if (trigger > 0) {
        spray.current = trigger;
        sprayState.age = 0;
        sprayState.origin.set(m.position.x, Math.min(0.3, m.position.y), m.position.z);
        sprayState.direction = Math.atan2(visualBall.vx, visualBall.vz);
        sprayState.speed = Math.min(2.8, 0.6 + speed * 0.075);
      }
      if (snap || wet <= 0) spray.current = 0;
      if (spray.current > 0 && sprayState.age < 0.46) {
        p.visible = true;
        const age = sprayState.age;
        const fade = 1 - age / 0.46;
        for (let i = 0; i < 12; i++) {
          const spread = (i / 11 - 0.5) * 1.65;
          const angle = sprayState.direction + spread;
          const travel = age * sprayState.speed * (0.7 + (i % 4) * 0.16);
          const sprite = sprayState.sprite;
          sprite.position.set(
            sprayState.origin.x + Math.sin(angle) * travel,
            Math.max(0.025, sprayState.origin.y + age * (1.1 + (i % 3) * 0.3) - age * age * 3.6),
            sprayState.origin.z + Math.cos(angle) * travel,
          );
          sprite.quaternion.copy(camera.quaternion);
          sprite.rotateZ(-spread * 0.6);
          sprite.scale.set(0.55 + age, (0.7 + (i % 3) * 0.25) * fade, 1);
          sprite.updateMatrix();
          p.setMatrixAt(i, sprite.matrix);
        }
        p.instanceMatrix.needsUpdate = true;
        (p.material as THREE.MeshBasicMaterial).opacity = 0.38 * spray.current * fade;
      } else {
        p.visible = false;
        spray.current = 0;
      }
    }
  });
  const ball = (
    <mesh ref={ref} castShadow={false} position={[0, 0.13, 0]} renderOrder={OVER_SHADOWS}>
      <sphereGeometry args={[0.12, high ? 40 : 18, high ? 26 : 12]} />
      {high ? (
        <meshPhysicalMaterial
          ref={matRef as RefObject<THREE.MeshPhysicalMaterial>}
          {...seamRelief}
          map={textures?.map ?? null}
          emissive={night ? (hiVis ? "#d6e635" : "#e2ebf5") : "#000000"}
          emissiveMap={night ? (textures?.map ?? null) : null}
          emissiveIntensity={night ? 0.05 : 0}
          bumpMap={textures?.bumpMap ?? null}
          bumpScale={0.003}
          roughnessMap={textures?.roughnessMap ?? null}
          color={hiVis ? "#f2ff45" : "#d3d4d0"}
          roughness={0.65 - wet * 0.27}
          metalness={0}
          clearcoat={0.22 + wet * 0.38}
          clearcoatRoughness={0.38 - wet * 0.22}
          envMapIntensity={0.8 + wet * 0.8}
        />
      ) : (
        <meshStandardMaterial
          ref={matRef as RefObject<THREE.MeshStandardMaterial>}
          onBeforeCompile={dimUnderStands}
          map={textures?.map ?? null}
          emissive={night ? (hiVis ? "#d6e635" : "#e2ebf5") : "#000000"}
          emissiveMap={night ? (textures?.map ?? null) : null}
          emissiveIntensity={night ? 0.14 : 0}
          bumpMap={quality === "baixa" ? null : (textures?.bumpMap ?? null)}
          bumpScale={0.0012}
          roughnessMap={textures?.roughnessMap ?? null}
          // bola de alta visibilidade na neve; molhada reflete mais a luz
          color={hiVis ? "#f2ff45" : "#ffffff"}
          roughness={0.65 - wet * 0.27}
          metalness={0}
          envMapIntensity={0.8 + wet * 0.8}
        />
      )}
    </mesh>
  );
  return (
    <group ref={censusRef("ball")}>
      {ball}
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[0.21, 16]} />
        <meshBasicMaterial
          map={shadowTexture}
          color="#000000"
          transparent
          opacity={0.42}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>
      <instancedMesh
        ref={puff}
        args={[undefined, undefined, 12]}
        visible={false}
        frustumCulled={false}
      >
        <planeGeometry args={[0.09, 0.2]} />
        <meshBasicMaterial
          map={sprayTexture}
          color="#cfe6ff"
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
          forceSinglePass
        />
      </instancedMesh>
    </group>
  );
}

/* ------------------------------------------------------------------ câmera */

/**
 * Diretor de câmera.
 *
 * Em vez de um único enquadramento seguindo a bola (que treme e cansa), a cena
 * tem um repertório de planos de transmissão. O diretor escolhe o plano pelo
 * contexto do lance, respeita um tempo mínimo em cada corte e evita repetir o
 * mesmo enquadramento em sequência. O amortecimento é por tempo real, com zona
 * morta ao redor da bola, o que elimina o tremor de alta frequência.
 */
