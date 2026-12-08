/** Match ball mesh, bounce deformation and contact shadow. */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { censusRef } from "@/game/scene-census";
import { footballTextures } from "./textures/ball";
import { ktx2, needsKtx2ProceduralFallback, useKtx2Revision } from "@/game/textures/ktx2";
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
import { softShadowTexture } from "../players/soft-shadow";

export function Ball({
  sim,
  quality,
  hiVis = false,
  wet = 0,
}: {
  sim: SimView;
  quality: Quality;
  hiVis?: boolean;
  wet?: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const puff = useRef<THREE.Mesh>(null);
  const spray = useRef(0);
  const high = quality === "alta";
  const textureRevision = useKtx2Revision();
  const textures = useMemo(() => {
    void textureRevision;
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
      map: map ?? fallback?.map ?? null,
      bumpMap: bumpMap ?? fallback?.bumpMap ?? null,
      roughnessMap: roughnessMap ?? fallback?.roughnessMap ?? null,
    };
  }, [high, textureRevision]);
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
  useFrame((_, dt) => {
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
    m.position.y = Math.max(0.12, visualBall.height);
    const prior = previous.current;
    const verticalVelocity =
      sim.visualBall?.vy ?? (prior && delta > 0 ? (visualBall.height - prior.height) / delta : 0);
    const impact =
      prior && !snap ? ballGroundImpact(prior.vy, verticalVelocity, visualBall.height) : 0;
    if (prior && !snap) {
      const kick = Math.hypot(visualBall.vx - prior.vx, visualBall.vz - prior.vz);
      if (impact > 0) {
        response.impact(impact);
        squashAxis.set(0, 1, 0);
      } else if (kick > 3.5) {
        response.impact(kick);
        squashAxis.set(visualBall.vx - prior.vx, 0, visualBall.vz - prior.vz).normalize();
      }
    }
    rotatePresentationBall(m, axis, visualBall, sim.visualBall?.spin ?? 0, delta, snap, dx, dz);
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
      s.position.set(m.position.x, 0.018, m.position.z);
      const appearance = ballShadowAppearance(visualBall.height, shadowOut);
      s.scale.setScalar(appearance.scale);
      (s.material as THREE.MeshBasicMaterial).opacity = appearance.opacity;
    }
    // respingo: quicada no gramado molhado levanta água
    const p = puff.current;
    if (p) {
      spray.current = Math.max(spray.current, ballWaterSpray(impact, wet));
      if (spray.current > 0) {
        spray.current = Math.max(0, spray.current - delta * 3);
        p.visible = true;
        p.position.set(m.position.x, 0.06, m.position.z);
        p.scale.setScalar(0.3 + (1 - spray.current) * 1.4);
        (p.material as THREE.MeshBasicMaterial).opacity = 0.4 * spray.current;
      } else if (p.visible) {
        p.visible = false;
      }
    }
  });
  const ball = (
    <mesh ref={ref} castShadow={quality === "alta"} position={[0, 0.13, 0]}>
      <sphereGeometry args={[0.12, high ? 28 : 18, high ? 20 : 12]} />
      {high ? (
        <meshPhysicalMaterial
          map={textures?.map ?? null}
          bumpMap={textures?.bumpMap ?? null}
          bumpScale={0.0012}
          roughnessMap={textures?.roughnessMap ?? null}
          color={hiVis ? "#f2ff45" : "#ffffff"}
          roughness={0.65 - wet * 0.27}
          metalness={0}
          clearcoat={0.22 + wet * 0.38}
          clearcoatRoughness={0.38 - wet * 0.2}
          envMapIntensity={0.8 + wet * 0.8}
        />
      ) : (
        <meshStandardMaterial
          map={textures?.map ?? null}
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
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.18, 16]} />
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
      <mesh ref={puff} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.12, 0.3, 20]} />
        <meshBasicMaterial color="#cfe6ff" transparent opacity={0} depthWrite={false} />
      </mesh>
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
