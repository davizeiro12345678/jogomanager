import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import * as THREE from "three";
import { createStaticStadiumObserver as Candidate } from "../src/game/static-stadium-batch.ts";

const alternate = process.argv
  .find((x) => x.startsWith("--baseline="))
  ?.slice("--baseline=".length);
const Baseline = alternate
  ? (await import(new URL(alternate, import.meta.url))).createStaticStadiumObserver
  : Candidate;
if (typeof Baseline !== "function") throw Error("Baseline export unavailable");

function scene() {
  const root = new THREE.Group();
  let parent = root;
  const objects = [root];
  for (let i = 0; i < 5; i++) {
    const child = new THREE.Group();
    parent.add(child);
    objects.push(child);
    parent = child;
  }
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial();
  for (let i = 0; i < 150; i++) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(i % 15, Math.floor(i / 15) * 0.1, 0);
    parent.add(mesh);
    objects.push(mesh);
  }
  let tagReads = 0;
  for (const object of objects)
    for (const tag of ["cinematicDynamic", "staticBatchDynamic"])
      Object.defineProperty(object.userData, tag, {
        configurable: true,
        get() {
          tagReads++;
          return false;
        },
      });
  return {
    root,
    geometry,
    material,
    read: () => tagReads,
    reset: () => {
      tagReads = 0;
    },
  };
}
const fixture = scene();
const a = Baseline(fixture.root),
  b = Candidate(fixture.root);
try {
  const startA = a.read(),
    startB = b.read();
  assert.deepEqual(startA, startB);
  fixture.reset();
  assert.strictEqual(a.read(), startA);
  const countA = fixture.read();
  fixture.reset();
  assert.strictEqual(b.read(), startB);
  const countB = fixture.read();
  for (let i = 0; i < 5; i++) {
    a.read();
    b.read();
  }
  const runs = { baseline: [], candidate: [] };
  const measure = (observer) => {
    const begin = performance.now();
    for (let i = 0; i < 12; i++) observer.read();
    return performance.now() - begin;
  };
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) {
      runs.baseline.push(measure(a));
      runs.candidate.push(measure(b));
    } else {
      runs.candidate.push(measure(b));
      runs.baseline.push(measure(a));
    }
  }
  const med = (arr) => [...arr].sort((x, y) => x - y)[Math.floor(arr.length / 2)];
  const report = {
    benchmark: "static-stadium-clean-observer",
    node: process.version,
    environment: process.platform,
    workload:
      "150 shared-material meshes, 5 nested groups, 12 clean reads per sample, ABBA, 12 pairs",
    baselineSource: alternate || "candidate A/A",
    ancestryReads: {
      baseline: countA,
      candidate: countB,
      reductionPercent: (100 * (countA - countB)) / countA,
    },
    medianMs: { baseline: med(runs.baseline), candidate: med(runs.candidate) },
    speedup: med(runs.baseline) / med(runs.candidate),
    baselineSamplesMs: runs.baseline,
    candidateSamplesMs: runs.candidate,
    semanticsEqual: startA.revision === startB.revision,
  };
  console.log("STADIUM_OBSERVER_ABBA", JSON.stringify(report));
  assert.ok(report.semanticsEqual);
} finally {
  a.dispose();
  b.dispose();
  fixture.geometry.dispose();
  fixture.material.dispose();
}
