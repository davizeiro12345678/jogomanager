import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { underStands } from "./stand-shade";
import { applyFinishes, finishSlot, pointAtFinish, type SurfaceFinish } from "./surface-finish";

export interface RigidActorBatch {
  meshes: THREE.SkinnedMesh[];
  sources: THREE.Mesh[];
  sync(): void;
  dispose(): void;
}

/** Preserve each rigid part's animation with a bone, while compatible opaque
 * surfaces share a draw. Source refs remain alive for the existing animators. */
export function batchRigidActors(root: THREE.Group): RigidActorBatch {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const sources: THREE.Mesh[] = [];
  root.traverseVisible((object) => {
    const mesh = object as THREE.Mesh;
    const material = mesh.material as THREE.MeshStandardMaterial | undefined;
    if (
      mesh.isMesh &&
      !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
      !(mesh as THREE.InstancedMesh).isInstancedMesh &&
      material?.isMeshStandardMaterial &&
      !(material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial &&
      !material.transparent &&
      !material.map &&
      !material.normalMap &&
      !material.alphaMap &&
      !material.roughnessMap &&
      !material.metalnessMap &&
      !material.emissiveMap &&
      !material.aoMap &&
      !material.lightMap &&
      !material.bumpMap &&
      !material.displacementMap &&
      !Object.hasOwn(material, "onBeforeCompile") &&
      Object.keys(mesh.geometry.morphAttributes).length === 0
    )
      sources.push(mesh);
  });
  // Only source ancestors are needed to copy animated poses. Visiting the
  // generated skins, skeleton and unrelated scenery here repeats the full
  // renderer world update on every frame.
  const needed = new Set<THREE.Object3D>();
  for (const source of sources)
    for (let node: THREE.Object3D | null = source; node && node !== root; node = node.parent)
      needed.add(node);
  const sourceNodes: { node: THREE.Object3D; parent: THREE.Object3D | null }[] = [];
  root.traverse((node) => {
    if (needed.has(node)) sourceNodes.push({ node, parent: node.parent });
  });
  const boneRoot = new THREE.Bone();
  const bones = sources.map((source) => {
    const bone = new THREE.Bone();
    bone.matrixAutoUpdate = false;
    bone.matrix.multiplyMatrices(inverse, source.matrixWorld);
    boneRoot.add(bone);
    return bone;
  });
  root.add(boneRoot);
  root.updateWorldMatrix(true, true);
  const skeleton = new THREE.Skeleton(bones);
  const buckets = new Map<
    string,
    {
      material: THREE.MeshStandardMaterial;
      parts: THREE.BufferGeometry[];
      /** Finish index of each part. */
      slots: number[];
      finishes: SurfaceFinish[];
      source: THREE.Mesh;
    }
  >();
  for (let index = 0; index < sources.length; index++) {
    const source = sources[index]!;
    const material = source.material as THREE.MeshStandardMaterial;
    const key = [
      material.envMap?.uuid,
      material.envMapIntensity,
      material.emissive.getHexString(),
      material.emissiveIntensity,
      material.side,
      material.flatShading,
      material.toneMapped,
      material.fog,
      material.depthTest,
      material.depthWrite,
      source.castShadow,
      source.receiveShadow,
    ].join("|");
    const geometry = source.geometry.index
      ? source.geometry.toNonIndexed()
      : source.geometry.clone();
    geometry.applyMatrix4(bones[index]!.matrix);
    for (const name of Object.keys(geometry.attributes))
      if (!["position", "normal", "uv", "color"].includes(name)) geometry.deleteAttribute(name);
    if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
    const count = geometry.getAttribute("position").count;
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    const authored = material.vertexColors ? geometry.getAttribute("color") : undefined;
    const colors = new Float32Array(count * 3);
    const indices = new Float32Array(count * 4);
    const weights = new Float32Array(count * 4);
    for (let vertex = 0; vertex < count; vertex++) {
      colors[vertex * 3] = material.color.r * (authored?.getX(vertex) ?? 1);
      colors[vertex * 3 + 1] = material.color.g * (authored?.getY(vertex) ?? 1);
      colors[vertex * 3 + 2] = material.color.b * (authored?.getZ(vertex) ?? 1);
      indices[vertex * 4] = index;
      weights[vertex * 4] = 1;
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("skinIndex", new THREE.Float32BufferAttribute(indices, 4));
    geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weights, 4));
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { material, parts: [], slots: [], finishes: [], source };
      buckets.set(key, bucket);
    }
    bucket.parts.push(geometry);
    bucket.slots.push(finishSlot(bucket.finishes, material));
  }
  const meshes: THREE.SkinnedMesh[] = [];
  const textures: THREE.Texture[] = [];
  for (const bucket of buckets.values()) {
    const mixed = bucket.finishes.length > 1;
    if (mixed)
      bucket.parts.forEach((part, index) =>
        pointAtFinish(part, bucket.slots[index]!, bucket.finishes.length),
      );
    const geometry = mergeGeometries(bucket.parts)!;
    bucket.parts.forEach((part) => part.dispose());
    const material = underStands(bucket.material.clone());
    material.color.set("white");
    material.vertexColors = true;
    if (mixed) textures.push(applyFinishes(material, bucket.finishes));
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.castShadow = bucket.source.castShadow;
    mesh.receiveShadow = bucket.source.receiveShadow;
    root.add(mesh);
    mesh.bind(skeleton, root.matrixWorld.clone());
    meshes.push(mesh);
  }
  for (const source of sources) source.visible = false;
  root.userData["rigidActorBatch"] = { sources, draws: meshes.length, bones: bones.length };
  let disposed = false;
  return {
    meshes,
    sources,
    sync() {
      if (disposed) return;
      if (sourceNodes.some(({ node, parent }) => node.parent !== parent)) {
        // A rare hierarchy edit retains the original complete update until
        // the owner rebuilds its batch; cached ancestry must never freeze it.
        root.updateWorldMatrix(true, true);
      } else {
        root.updateWorldMatrix(true, false);
        for (const { node } of sourceNodes) {
          if (node.matrixAutoUpdate) node.updateMatrix();
          if (node.matrixWorldAutoUpdate) {
            if (node.parent === null) node.matrixWorld.copy(node.matrix);
            else node.matrixWorld.multiplyMatrices(node.parent.matrixWorld, node.matrix);
          }
        }
      }
      inverse.copy(root.matrixWorld).invert();
      for (let index = 0; index < sources.length; index++) {
        const source = sources[index]!;
        source.visible = false;
        bones[index]!.matrix.multiplyMatrices(inverse, source.matrixWorld);
        bones[index]!.matrixWorldNeedsUpdate = true;
      }
      boneRoot.updateWorldMatrix(false, true);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      delete root.userData["rigidActorBatch"];
      for (const source of sources) source.visible = true;
      for (const mesh of meshes) {
        root.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      for (const texture of textures) texture.dispose();
      root.remove(boneRoot);
      skeleton.dispose();
    },
  };
}
