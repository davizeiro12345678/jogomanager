import assert from "node:assert/strict";
import test from "node:test";
import { sameEvidenceSceneScenario } from "./compare-match3d-evidence.mjs";

const original = {
  id: "broadcast",
  label: "Alto · transmissão · dia",
  seed: "graphics-broadcast-v1",
  quality: "baixa",
  camera: "broadcast",
  requested: { scenario: "broadcast", quality: "baixa" },
  viewport: { width: 1280, height: 720, dpr: 1 },
};
const corrected = {
  ...original,
  viewport: { width: 960, height: 540, dpr: 0.9 },
};

test("accepts only the documented metadata-only mobile-basic viewport correction", () => {
  assert.equal(sameEvidenceSceneScenario(original, corrected, "match-mobile-basic"), true);
  assert.equal(sameEvidenceSceneScenario(original, original, "match-broadcast"), true);
  assert.equal(sameEvidenceSceneScenario(original, corrected, "match-broadcast"), false);
});

test("rejects an arbitrary viewport, altered seed, altered quality, or altered camera", () => {
  for (const changed of [
    { ...corrected, viewport: { width: 960, height: 540, dpr: 1 } },
    { ...corrected, seed: "different-seed" },
    { ...corrected, quality: "media" },
    { ...corrected, camera: "tactical" },
  ]) {
    assert.equal(sameEvidenceSceneScenario(original, changed, "match-mobile-basic"), false);
  }
});

test("rejects different baseline viewport and incomplete scene metadata", () => {
  assert.equal(
    sameEvidenceSceneScenario(
      { ...original, viewport: corrected.viewport },
      corrected,
      "match-mobile-basic",
    ),
    true,
  );
  assert.equal(sameEvidenceSceneScenario({}, corrected, "match-mobile-basic"), false);
  assert.equal(sameEvidenceSceneScenario(original, null, "match-mobile-basic"), false);
});
