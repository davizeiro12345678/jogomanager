import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { puddleWaterCoverage } from "@/game/broadcast-surface";
import { buildPuddleInstanceMatrices, PUDDLE_COUNT } from "@/game/puddle-instance-data";
import { createPuddleRippleMaterial } from "@/game/puddle-ripple-material";

function waterMask() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const alpha = Math.round(
        puddleWaterCoverage(((x + 0.5) / size) * 2 - 1, ((y + 0.5) / size) * 2 - 1) * 255,
      );
      const index = (y * size + x) * 4;
      data[index] = data[index + 1] = data[index + 2] = alpha;
      data[index + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** One instanced optical layer: the feathered mask leaves the grass visible
 * through the edge of each puddle instead of a hard floating black ellipse. */
export function Puddles({
  wet,
  webgl2 = true,
  night = false,
}: {
  wet: number;
  webgl2?: boolean;
  night?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const matrices = useMemo(() => buildPuddleInstanceMatrices(FIELD_X, FIELD_Z), []);
  const geometry = useMemo(() => new THREE.CircleGeometry(1, 20), []);
  const mask = useMemo(waterMask, []);
  const { material, uniforms } = useMemo(
    () => createPuddleRippleMaterial(mask, webgl2, false),
    [mask, webgl2],
  );
  useFrame(({ clock }) => {
    uniforms.uPuddleTime.value = clock.elapsedTime;
  });
  useLayoutEffect(() => {
    material.opacity = Math.min(0.14, 0.055 + wet * 0.08);
    material.envMapIntensity = night ? 0.55 : 0.75;
    uniforms.uPuddleNight.value = night ? 1 : 0;
  }, [material, uniforms, wet, night]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    (mesh.instanceMatrix.array as Float32Array).set(matrices);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => mesh.dispose();
  }, [matrices]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => mask.dispose(), [mask]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, PUDDLE_COUNT]}
      renderOrder={3}
      dispose={null}
    />
  );
}
