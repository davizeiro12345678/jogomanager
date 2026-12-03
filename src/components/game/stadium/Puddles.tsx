import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { puddleWaterCoverage } from "@/game/broadcast-surface";
import { buildPuddleInstanceMatrices, PUDDLE_COUNT } from "@/game/puddle-instance-data";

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
export function Puddles({ wet }: { wet: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const matrices = useMemo(() => buildPuddleInstanceMatrices(FIELD_X, FIELD_Z), []);
  const geometry = useMemo(() => new THREE.CircleGeometry(1, 20), []);
  const mask = useMemo(waterMask, []);
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#496a60",
        alphaMap: mask,
        roughness: 0.18,
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        envMapIntensity: 1.35,
      }),
    [mask],
  );
  useLayoutEffect(() => {
    material.opacity = 0.09 + wet * 0.16;
  }, [material, wet]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    (mesh.instanceMatrix.array as Float32Array).set(matrices);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => mesh.dispose();
  }, [matrices]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      mask.dispose();
    },
    [geometry, mask, material],
  );
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, PUDDLE_COUNT]}
      renderOrder={3}
      dispose={null}
    />
  );
}
