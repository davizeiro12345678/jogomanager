import { capPointSize } from "@/game/point-size-guard";
import { useFrame, useThree } from "@react-three/fiber";
import { memo, useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { censusRef } from "@/game/scene-census";
import type { TimeOfDay } from "@/game/matchday";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { touchlineLitter } from "@/game/broadcast-surface";

const POINT_CAP = capPointSize(10);
const BIRDS = 7;
const PAPERS = 22;
const MOTHS = 64;

function gullGeometry() {
  const wings = [-1, 1].map((side) => {
    const geometry = new THREE.PlaneGeometry(0.56, 0.18);
    geometry.translate(side * 0.28, 0, 0);
    geometry.rotateZ(side * -0.42);
    return geometry;
  });
  const merged = mergeGeometries(wings, false)!;
  wings.forEach((geometry) => geometry.dispose());
  return merged;
}

/** Three fixed batches; only the render-clock uniform changes during playback. */
export const AmbientLife = memo(function AmbientLife({ time }: { time: TimeOfDay }) {
  const night = time === "noite";
  const renderer = useThree((state) => state.gl);
  const data = useMemo(() => {
    const uTime = { value: 0 };
    const gull = gullGeometry();
    const paper = new THREE.PlaneGeometry(0.16, 0.12);
    const moth = new THREE.BufferGeometry();
    const birdSeeds = new Float32Array(BIRDS * 4);
    for (let i = 0; i < BIRDS; i++) {
      birdSeeds.set(
        [
          // Outside the ground: over the pitch they crossed the high cameras.
          88 + (i % 3) * 12 + ((i * 7) % 9),
          34 + ((i * 13) % 14),
          (0.05 + (i % 4) * 0.012) * (i % 2 ? 1 : -1),
          (i / BIRDS) * Math.PI * 2,
        ],
        i * 4,
      );
    }
    gull.setAttribute("ambientSeed", new THREE.InstancedBufferAttribute(birdSeeds, 4));
    const paperSeeds = new Float32Array(PAPERS * 4);
    const paperOrigins = new Float32Array(PAPERS * 3);
    for (let i = 0; i < PAPERS; i++) {
      paperOrigins.set(
        [((i * 37) % 120) - 60, 0.1 + ((i * 23) % 40) / 22, touchlineLitter(i, FIELD_Z)],
        i * 3,
      );
      paperSeeds.set([(i % 5) * 1.3, 1 + (i % 3), i * 1.7, i], i * 4);
    }
    paper.setAttribute("ambientSeed", new THREE.InstancedBufferAttribute(paperSeeds, 4));
    paper.setAttribute("ambientOrigin", new THREE.InstancedBufferAttribute(paperOrigins, 3));
    const mothPositions = new Float32Array(MOTHS * 3);
    const mothSeeds = new Float32Array(MOTHS * 4);
    for (let i = 0; i < MOTHS; i++) {
      const lamp = i % 4;
      mothPositions.set(
        [
          (lamp < 2 ? 1 : -1) * (FIELD_X + 20),
          27.5 + ((i * 5) % 30) / 10,
          (lamp % 2 === 0 ? 1 : -1) * (FIELD_Z + 22),
        ],
        i * 3,
      );
      mothSeeds.set(
        [1.2 + ((i * 7) % 10) / 6, 1.5 + ((i * 11) % 20) / 8, (i / MOTHS) * Math.PI * 2, i],
        i * 4,
      );
    }
    moth.setAttribute("position", new THREE.BufferAttribute(mothPositions, 3));
    moth.setAttribute("ambientSeed", new THREE.BufferAttribute(mothSeeds, 4));
    const birdMaterial = new THREE.MeshBasicMaterial({ color: "#cfd7df", side: THREE.DoubleSide });
    // Unlit: a grey that passes for white paper in the shade of the roof too.
    const paperMaterial = new THREE.MeshBasicMaterial({ color: "#8f8b82", side: THREE.DoubleSide });
    const mothMaterial = new THREE.PointsMaterial({
      ...POINT_CAP,
      color: "#ffe9b8",
      size: 0.14,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const patch = (material: THREE.Material, kind: "bird" | "paper" | "moth") => {
      material.customProgramCacheKey = () => `ambient-gpu-v6:${kind}`;
      material.onBeforeCompile = (shader) => {
        shader.uniforms["uTime"] = uTime;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <common>",
          `#include <common>
          uniform float uTime; attribute vec4 ambientSeed;
          ${kind === "paper" ? "attribute vec3 ambientOrigin;" : ""}`,
        );
        const motion =
          kind === "bird"
            ? `
          float a = ambientSeed.w + uTime * ambientSeed.z;
          float flap = sin(uTime * 2.7 + ambientSeed.w) * 0.25;
          transformed.y += abs(position.x) * flap;
          float yaw = -a + (ambientSeed.z > 0.0 ? 0.0 : 3.14159265);
          transformed.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * transformed.xz;
          transformed += vec3(cos(a) * ambientSeed.x, ambientSeed.y + sin(uTime * 0.7 + ambientSeed.w) * 1.5, sin(a) * ambientSeed.x * 0.75);
        `
            : kind === "paper"
              ? `
          float tumble = uTime * ambientSeed.y + ambientSeed.x;
          transformed.yz = mat2(cos(tumble), -sin(tumble), sin(tumble), cos(tumble)) * transformed.yz;
          float spin = ambientSeed.x * 2.0 + uTime * 0.7;
          transformed.xz = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * transformed.xz;
          transformed += vec3(mod(ambientOrigin.x + uTime * 1.1 + 60.0, 120.0) - 60.0,
            ambientOrigin.y + sin(uTime * 1.3 + ambientSeed.z) * 0.35,
            ambientOrigin.z + sin(uTime * 0.4 + ambientSeed.w) * 0.7);
        `
              : `
          float a = ambientSeed.z + uTime * ambientSeed.y;
          transformed += vec3(cos(a) * ambientSeed.x, sin(uTime * 2.1 + ambientSeed.w) * 0.8, sin(a * 1.3) * ambientSeed.x);
        `;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>\n${motion}`,
        );
        if (kind === "moth") {
          shader.vertexShader = shader.vertexShader.replace(
            "#include <fog_vertex>",
            "#include <fog_vertex>\n\tgl_PointSize = min(gl_PointSize, 10.0);",
          );
        }
      };
    };
    patch(birdMaterial, "bird");
    patch(paperMaterial, "paper");
    patch(mothMaterial, "moth");
    // Identity instance transforms are initialized once by Three, never uploaded per frame.
    const birds = new THREE.InstancedMesh(gull, birdMaterial, BIRDS);
    const papers = new THREE.InstancedMesh(paper, paperMaterial, PAPERS);
    const moths = new THREE.Points(moth, mothMaterial);
    for (const object of [birds, papers, moths]) object.frustumCulled = false;
    return {
      uTime,
      birds,
      papers,
      moths,
      geometries: [gull, paper, moth],
      materials: [birdMaterial, paperMaterial, mothMaterial],
    };
  }, []);
  useEffect(() => {
    if ((renderer as { isWebGLRenderer?: boolean }).isWebGLRenderer) return;
    // Native WebGPU does not run GLSL hooks. Retain readable static props,
    // with one initialization upload rather than resurrecting CPU animation.
    const dummy = new THREE.Object3D();
    const seeds = data.birds.geometry.getAttribute("ambientSeed");
    for (let index = 0; index < BIRDS; index++) {
      const phase = seeds.getW(index);
      dummy.position.set(
        Math.cos(phase) * seeds.getX(index),
        seeds.getY(index),
        Math.sin(phase) * seeds.getX(index) * 0.75,
      );
      dummy.updateMatrix();
      data.birds.setMatrixAt(index, dummy.matrix);
    }
    const origins = data.papers.geometry.getAttribute("ambientOrigin");
    for (let index = 0; index < PAPERS; index++) {
      dummy.position.set(origins.getX(index), origins.getY(index), origins.getZ(index));
      dummy.updateMatrix();
      data.papers.setMatrixAt(index, dummy.matrix);
    }
    data.birds.instanceMatrix.needsUpdate = true;
    data.papers.instanceMatrix.needsUpdate = true;
  }, [data, renderer]);
  useEffect(
    () => () => {
      data.birds.dispose();
      data.papers.dispose();
      data.geometries.forEach((geometry) => geometry.dispose());
      data.materials.forEach((material) => material.dispose());
    },
    [data],
  );
  useFrame(({ clock }) => {
    data.uTime.value = clock.elapsedTime;
  });
  return (
    <group ref={censusRef("props")} name="ambient-life" dispose={null}>
      {!night ? <primitive object={data.birds} dispose={null} /> : null}
      <primitive object={data.papers} dispose={null} />
      {night ? <primitive object={data.moths} dispose={null} /> : null}
    </group>
  );
});
