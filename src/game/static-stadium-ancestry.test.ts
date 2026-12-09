import { expect, it } from "vitest";
import * as THREE from "three";
import { captureStaticStadiumState, createStaticStadiumObserver } from "./static-stadium-batch";

it("notices a dynamic ancestor outside the observed group without losing a static subtree", () => {
  const outside = new THREE.Group();
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  outside.add(root);
  root.add(mesh);
  const observer = createStaticStadiumObserver(root);
  try {
    const initial = observer.read();
    outside.userData["cinematicDynamic"] = true;
    const hidden = observer.read();
    expect(hidden).toEqual(captureStaticStadiumState(root));
    expect(hidden.revision).not.toBe(initial.revision);
    outside.userData["cinematicDynamic"] = false;
    expect(observer.read()).toEqual(captureStaticStadiumState(root));
    expect(observer.read().revision).toBe(initial.revision);
  } finally {
    observer.dispose();
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }
});

it("scans each static branch ancestry only once per clean observer visit", () => {
  const root = new THREE.Group();
  let parent: THREE.Group = root;
  const ancestors = [root];
  for (let level = 0; level < 5; level++) {
    const group = new THREE.Group();
    parent.add(group);
    ancestors.push(group);
    parent = group;
  }
  const sharedGeometry = new THREE.BoxGeometry();
  const sharedMaterial = new THREE.MeshStandardMaterial();
  const meshes: THREE.Mesh[] = [];
  for (let index = 0; index < 150; index++) {
    const mesh = new THREE.Mesh(sharedGeometry, sharedMaterial);
    parent.add(mesh);
    meshes.push(mesh);
  }
  let tagReads = 0;
  for (const object of [...ancestors, ...meshes]) {
    for (const tag of ["cinematicDynamic", "staticBatchDynamic"]) {
      Object.defineProperty(object.userData, tag, {
        configurable: true,
        get() {
          tagReads++;
          return false;
        },
      });
    }
  }
  const observer = createStaticStadiumObserver(root);
  try {
    const first = observer.read();
    expect(first).toEqual(captureStaticStadiumState(root));
    tagReads = 0;
    expect(observer.read()).toBe(first);
    // Never scan the same static mesh hierarchy repeatedly inside one
    // observation; the ancestor-tag access budget prevents that regression.
    expect(tagReads).toBeLessThan(1200);
  } finally {
    observer.dispose();
    sharedGeometry.dispose();
    sharedMaterial.dispose();
  }
});
