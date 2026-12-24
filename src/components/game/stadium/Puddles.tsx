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

/**
 * WebGPU only: that renderer ignores GLSL, so it keeps twelve instanced water
 * patches with a feathered mask. WebGL2 floods the worn turf in the pitch
 * shader (`turfPool`), without this extra transparent layer.
 */
export function Puddles({ wet, night = false }: { wet: number; night?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { geometry, mask, material } = useMemo(() => {
    const alphaMap = waterMask();
    return {
      geometry: new THREE.CircleGeometry(1, 20),
      mask: alphaMap,
      material: new THREE.MeshPhysicalMaterial({
        color: "#0b1a14",
        alphaMap,
        roughness: 0.34,
        metalness: 0,
        clearcoat: 0.22,
        clearcoatRoughness: 0.3,
        transparent: true,
        depthWrite: false,
      }),
    };
  }, []);
  useLayoutEffect(() => {
    material.opacity = Math.min(0.14, 0.055 + wet * 0.08);
    material.envMapIntensity = night ? 0.55 : 0.75;
  }, [material, wet, night]);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    (mesh.instanceMatrix.array as Float32Array).set(buildPuddleInstanceMatrices(FIELD_X, FIELD_Z));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    return () => mesh.dispose();
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      mask.dispose();
      material.dispose();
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
