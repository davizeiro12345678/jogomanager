// ============================================================================
//  rig-geometry.ts
//  Construção de malha mesclada por junta para o rig dos jogadores.
//
//  O rig procedural desenhava cada volume (músculo, manga, caneleira, cadarço,
//  travas…) como uma malha própria. Um único atleta chegava a ~117 meshes, e
//  cada malha é um draw call: com 6 heróis em campo, só de jogadores eram ~700
//  desenhos — o triplo do orçamento do perfil Alto (260).
//
//  A correção é mesclar as malhas que compartilham a MESMA transformação rígida
//  (a mesma junta) e o MESMO material. A aparência não muda: as geometrias são
//  cozidas no espaço da junta uma única vez, e a junta continua girando igual.
//  Um atleta sai de ~117 para ~45 malhas em LOD 0 (e ~30 nas LODs distantes,
//  onde os detalhes finos ficam ocultos).
//
//  Nada aqui depende de WebGL: os testes constroem geometria três em Node.
// ============================================================================

import * as THREE from "three";
import { FOOTBALL_BOOT_PROFILE, bootCrossSectionAt } from "./boot-profile";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  generateRigSectionFallback,
  rigSectionIndices,
  rigSectionVertexCount,
  type RigSectionInput,
} from "./rig-section-kernel";

/** Transformação local de uma peça dentro da junta. */
export interface RigTransform {
  position?: readonly [number, number, number];
  /** rotação em radianos, ordem XYZ */
  rotation?: readonly [number, number, number];
  scale?: readonly [number, number, number] | number;
}

/** Uma peça do rig: geometria + material + matriz local na junta. */
export interface RigPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrix: THREE.Matrix4;
  castShadow: boolean;
}

/** Resultado do merge: uma malha por (material, sombra). */
export interface RigMesh {
  material: THREE.Material;
  geometry: THREE.BufferGeometry;
  castShadow: boolean;
}

const scratch = new THREE.Object3D();

/** Monta uma peça pronta para o merge. */
export function rigPart(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transform?: RigTransform,
  castShadow = false,
): RigPart {
  // A low-detail material does not consume authored pigment. Keeping that
  // unused attribute on just one limb would split an otherwise shared draw.
  if ((material as THREE.MeshStandardMaterial).vertexColors === false)
    geometry.deleteAttribute("color");
  if ((material as THREE.MeshStandardMaterial).vertexColors && !geometry.hasAttribute("color"))
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(
        new Float32Array(geometry.getAttribute("position").count * 3).fill(1),
        3,
      ),
    );
  scratch.position.fromArray(transform?.position ?? [0, 0, 0]);
  scratch.rotation.set(...(transform?.rotation ?? [0, 0, 0]));
  if (typeof transform?.scale === "number") scratch.scale.setScalar(transform.scale);
  else scratch.scale.fromArray(transform?.scale ?? [1, 1, 1]);
  scratch.updateMatrix();
  return { geometry, material, matrix: scratch.matrix.clone(), castShadow };
}

/**
 * Agrupa peças por (material, sombra), cozinha as transformações e mescla.
 * Se o merge falhar (atributos incompatíveis), devolve as peças individuais —
 * a silhueta nunca desaparece por causa de uma otimização.
 */
export function mergeRigParts(parts: RigPart[]): RigMesh[] {
  if (parts.length === 0) return [];
  const groups = new Map<string, RigPart[]>();
  for (const part of parts) {
    const key = `${part.material.uuid}|${part.castShadow ? 1 : 0}`;
    const list = groups.get(key);
    if (list) list.push(part);
    else groups.set(key, [part]);
  }

  const meshes: RigMesh[] = [];
  for (const group of groups.values()) {
    const baked = group.map((part) => part.geometry.clone().applyMatrix4(part.matrix));
    for (const geometry of mergeRigSurfaces(baked)) {
      geometry.computeBoundingSphere();
      geometry.computeBoundingBox();
      meshes.push({ material: group[0]!.material, geometry, castShadow: group[0]!.castShadow });
    }
  }
  for (const part of parts) part.geometry.dispose();
  return meshes;
}

/** Keep original surfaces on incompatible attributes; never erase anatomy. */
export function mergeRigSurfaces(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  if (!geometries.length) return [];
  const merged = geometries.length === 1 ? geometries[0]! : mergeGeometries(geometries, false);
  if (!merged) return geometries;
  for (const geometry of geometries) if (geometry !== merged) geometry.dispose();
  return [merged];
}

/** Smooth elliptical rings: waist, ribcage and shoulders have distinct widths.
 * Closed caps and UVs keep this compatible with the existing kit materials. */
export function anatomicalSection(
  rings: readonly { y: number; width: number; depth: number; centerDepth?: number }[],
  radial = 12,
  roundness = 1,
  caps: boolean | "bottom" | "top" = true,
  // Keep extra axial samples exactly where the silhouette changes fastest:
  // high-detail torsos and limbs get twice the rings, medium actors get the
  // same refinement at their cheaper radial count, and distant low actors
  // keep their original budget.
  subdivisions = radial >= 12 ? 6 : radial >= 8 ? 4 : 2,
): THREE.BufferGeometry {
  // Shape-preserving Hermite tangents avoid a bulge/ledge at every landmark.
  const sampled: { y: number; width: number; depth: number; centerDepth?: number }[] = [];
  for (let row = 0; row < rings.length - 1; row++) {
    const a = rings[row]!;
    const b = rings[row + 1]!;
    for (let step = 0; step < subdivisions; step++) {
      const t = step / subdivisions;
      const sample = (key: "width" | "depth" | "centerDepth") => {
        const value = (i: number) => rings[Math.max(0, Math.min(rings.length - 1, i))]![key] ?? 0;
        const tangent = (i: number) => {
          if (i === 0) return (value(1) - value(0)) / (rings[1]!.y - rings[0]!.y);
          if (i === rings.length - 1)
            return (value(i) - value(i - 1)) / (rings[i]!.y - rings[i - 1]!.y);
          const before = (value(i) - value(i - 1)) / (rings[i]!.y - rings[i - 1]!.y);
          const after = (value(i + 1) - value(i)) / (rings[i + 1]!.y - rings[i]!.y);
          return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
        };
        const span = b.y - a.y;
        return (
          (2 * t * t * t - 3 * t * t + 1) * value(row) +
          (t * t * t - 2 * t * t + t) * span * tangent(row) +
          (-2 * t * t * t + 3 * t * t) * value(row + 1) +
          (t * t * t - t * t) * span * tangent(row + 1)
        );
      };
      sampled.push({
        y: a.y + (b.y - a.y) * t,
        width: sample("width"),
        depth: sample("depth"),
        centerDepth: sample("centerDepth"),
      });
    }
  }
  sampled.push(rings[rings.length - 1]!);
  rings = sampled;
  const capBits = caps === true ? 3 : caps === "bottom" ? 1 : caps === "top" ? 2 : 0;
  const packedInput = {
    rings: new Float64Array(
      rings.flatMap((ring) => [ring.y, ring.width, ring.depth, ring.centerDepth ?? 0]),
    ),
    radial,
    roundness,
    caps: capBits,
  };
  return rigSectionGeometry(packedInput, generateRigSectionFallback(packedInput));
}

export function rigSectionGeometry(
  input: RigSectionInput,
  packed: Float32Array,
): THREE.BufferGeometry {
  if (!(packed instanceof Float32Array) || packed.length !== rigSectionVertexCount(input) * 5)
    throw new RangeError("Invalid rig section output");
  const positions = new Float32Array((packed.length / 5) * 3);
  const uvs = new Float32Array((packed.length / 5) * 2);
  for (let vertex = 0; vertex < packed.length / 5; vertex++) {
    const source = vertex * 5;
    positions.set([packed[source]!, packed[source + 1]!, packed[source + 2]!], vertex * 3);
    uvs.set([packed[source + 3]!, packed[source + 4]!], vertex * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(rigSectionIndices(input), 1));
  // Preserve only the side seam pairs; cap vertices keep their hard rim
  // normals. Later anatomy/cloth sculpting must smooth these same pairs again.
  geometry.userData["surfaceSeams"] = Array.from({ length: input.rings.length / 4 }, (_, row) => [
    row * (input.radial + 1),
    row * (input.radial + 1) + input.radial,
  ]);
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Sculpting recomputes normals; a split UV seam must remain visually smooth
 * after that pass. This uses authored pairs instead of welding vertices, so
 * cloth UVs and the separate normals on capped openings remain intact. */
export function refreshSurfaceNormals(geometry: THREE.BufferGeometry) {
  geometry.computeVertexNormals();
  const pairs = geometry.userData["surfaceSeams"] as [number, number][] | undefined;
  if (!pairs) return;
  const normals = geometry.getAttribute("normal");
  const average = new THREE.Vector3();
  for (const [a, b] of pairs) {
    average
      .set(
        normals.getX(a) + normals.getX(b),
        normals.getY(a) + normals.getY(b),
        normals.getZ(a) + normals.getZ(b),
      )
      .normalize();
    normals.setXYZ(a, average.x, average.y, average.z);
    normals.setXYZ(b, average.x, average.y, average.z);
  }
}

/** Sternomastoid contours and a small larynx live on the neck surface itself. */
export function neckSurface(geometry: THREE.BufferGeometry, radius: number, length: number) {
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / radius,
      y = position.getY(i) / length;
    const z = position.getZ(i);
    if (z <= 0) continue;
    const envelope = Math.sin(Math.min(1, Math.max(0, y / 1.25)) * Math.PI);
    const collarBase = Math.exp(-(((y - 0.13) / 0.22) ** 2));

    const tendon = Math.exp(-(((Math.abs(x) - 0.33 - y * 0.3) / 0.18) ** 2));
    const larynx = Math.exp(-((x / 0.32) ** 2) - ((y - 0.6) / 0.17) ** 2);
    position.setZ(
      i,
      z + radius * envelope * (tendon * 0.033 + larynx * 0.061 + collarBase * 0.023),
    );
  }
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Thenar volume and dorsal tendons refine the palm without changing knuckle pivots. */
export function palmSurface(
  geometry: THREE.BufferGeometry,
  radius: number,
  side: number,
  wrist?: { width: number; depth: number },
) {
  const position = geometry.getAttribute("position");
  if (wrist)
    for (let i = 0; i < position.count; i++) {
      // The palm is a squared section and the forearm an ellipse. Meeting them
      // directly left four corners standing proud of the wrist as a step.
      const t = THREE.MathUtils.smoothstep(position.getY(i) / radius, -0.5, -0.04);
      const x = position.getX(i),
        z = position.getZ(i);
      const reach = Math.hypot(x / wrist.width, z / wrist.depth);
      if (t <= 0 || reach < 1e-4) continue;
      const scale = THREE.MathUtils.lerp(1, 1 / reach, t);
      position.setX(i, x * scale);
      position.setZ(i, z * scale);
    }
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / radius,
      y = position.getY(i) / radius,
      z = position.getZ(i);
    const envelope = Math.sin(Math.min(1, Math.max(0, (y + 1.5) / 1.58)) * Math.PI);
    const thenar = Math.exp(-(((x * side - 0.36) / 0.34) ** 2) - ((y + 0.62) / 0.44) ** 2);
    const hypothenar = Math.exp(-(((x * side + 0.38) / 0.28) ** 2) - ((y + 0.72) / 0.46) ** 2);
    const tendon =
      (0.5 + Math.cos((x * Math.PI) / 0.36) * 0.5) * Math.exp(-(((y + 0.85) / 0.48) ** 2));
    // The dorsal side carries four shallow extensor runs that converge at the
    // wrist. They make an open hand read as a palm and knuckle plane rather
    // than a rounded mitten, while remaining in the same merged skin mesh.
    const dorsal = Math.max(0, -z / Math.max(radius * 0.1, Math.abs(z)));
    const knuckleBand = Math.exp(-(((y + 1.28) / 0.16) ** 2));
    const extensor =
      (0.5 + 0.5 * Math.cos((x * Math.PI * 3.7) / 0.9)) * Math.exp(-(((y + 0.82) / 0.5) ** 2));
    position.setZ(
      i,
      z +
        radius *
          envelope *
          (z > 0
            ? thenar * 0.082 + hypothenar * 0.036
            : -tendon * 0.024 - dorsal * (extensor * 0.022 + knuckleBand * 0.036)),
    );
  }
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Millimetre-scale folds baked once into cloth, with zero per-frame work. */
export function clothSurface(geometry: THREE.BufferGeometry, amplitude = 0.002) {
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const panel = geometry.getAttribute("color");
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const angle = u * Math.PI * 2;
    const hem = Math.exp(-(((v - 0.022) / 0.022) ** 2)) * 0.12;
    const seam = Math.exp(-((Math.cos(angle) / 0.075) ** 2)) * 0.065;
    const thread = Math.sin(angle * 38) * Math.sin(v * 180) * 0.006;
    const shade = (1 - hem - seam + thread) * (panel?.getX(i) ?? 1);
    colors.set([shade, shade, shade], i * 3);
    const fold =
      Math.sin(angle * 6 + v * 11) * Math.sin(v * Math.PI) * 0.45 +
      Math.sin(v * 39 + Math.cos(angle) * 8) * (1 - v) ** 2 * 0.55 +
      Math.sin(angle * 8) * Math.sin(v * Math.PI) ** 2 * 0.18 +
      // Diagonal tension from the shoulder and compressed fabric at the hem.
      Math.sin(angle * 5 - v * 17) * Math.exp(-(((v - 0.78) / 0.18) ** 2)) * 0.3 +
      Math.sin(angle * 3 + v * 23) * Math.exp(-(((v - 0.12) / 0.12) ** 2)) * 0.32;
    const x = position.getX(i),
      z = position.getZ(i),
      length = Math.hypot(x, z);
    if (length > 0.001)
      position.setXYZ(
        i,
        x + (x / length) * fold * amplitude,
        position.getY(i),
        z + (z / length) * fold * amplitude,
      );
  }
  refreshSurfaceNormals(geometry);
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Pectorals and shoulder blades shape the jersey itself; they never add
 * separate muscle meshes or move the neck/waist attachment landmarks. */
export function athleticTorsoSurface(
  geometry: THREE.BufferGeometry,
  width: number,
  height: number,
  blendFlanks = false,
) {
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i) / width;
    const y = (positions.getY(i) + height * 0.04) / height;
    const z = positions.getZ(i);
    const envelope = Math.sin(THREE.MathUtils.clamp(y, 0, 1) * Math.PI) ** 2;
    const pectoral = Math.exp(-(((Math.abs(x) - 0.46) / 0.31) ** 2) - ((y - 0.69) / 0.17) ** 2);
    const sternum = Math.exp(-((x / 0.12) ** 2) - ((y - 0.7) / 0.22) ** 2);
    const scapula = Math.exp(-(((Math.abs(x) - 0.48) / 0.3) ** 2) - ((y - 0.72) / 0.2) ** 2);
    const clavicle = Math.exp(-(((Math.abs(x) - 0.4) / 0.38) ** 2) - ((y - 0.88) / 0.065) ** 2);
    const oblique = Math.exp(-(((Math.abs(x) - 0.7) / 0.21) ** 2) - ((y - 0.37) / 0.23) ** 2);
    const lat = Math.exp(-(((Math.abs(x) - 0.72) / 0.24) ** 2) - ((y - 0.56) / 0.23) ** 2);
    const deltoid = Math.exp(-(((Math.abs(x) - 0.93) / 0.2) ** 2) - ((y - 0.8) / 0.12) ** 2);
    const serratus =
      Math.exp(-(((Math.abs(x) - 0.72) / 0.18) ** 2) - ((y - 0.48) / 0.2) ** 2) *
      (0.5 + 0.5 * Math.sin(y * Math.PI * 19));
    const lowerPec = Math.exp(-(((Math.abs(x) - 0.43) / 0.35) ** 2) - ((y - 0.58) / 0.12) ** 2);
    const abdomen = Math.exp(-((x / 0.62) ** 2) - ((y - 0.34) / 0.21) ** 2);
    const lumbar = Math.exp(-((x / 0.36) ** 2) - ((y - 0.35) / 0.25) ** 2);
    // Tailored cloth tension follows the obliques and lower back, with subtle
    // diagonal drape rather than a perfect cylindrical waist.
    const drape = Math.sin(y * 25 + Math.abs(x) * 5) * oblique * 0.013;
    // Shoulder cap and latissimus meet the ribcage as continuous surfaces.
    // The player's deterministic proportions and all bind pivots are retained.
    positions.setX(
      i,
      positions.getX(i) +
        Math.sign(x) *
          width *
          envelope *
          (deltoid * 0.045 + lat * 0.034 + serratus * 0.008 - oblique * 0.025),
    );
    const front =
      pectoral * 0.064 +
      lowerPec * 0.022 +
      clavicle * 0.027 -
      sternum * 0.02 -
      oblique * 0.019 +
      abdomen * 0.015 +
      drape;
    // A fuller upper back and tapered waist read from the broadcast camera.
    // The spine groove is a shallow relief, not a seam or separate mesh.
    const spinalFurrow = Math.exp(-((x / 0.095) ** 2) - ((y - 0.65) / 0.22) ** 2);
    const lowerTrap = Math.exp(-(((Math.abs(x) - 0.27) / 0.28) ** 2) - ((y - 0.76) / 0.16) ** 2);
    const back =
      -scapula * 0.064 -
      lat * 0.029 -
      lowerTrap * 0.019 +
      spinalFurrow * 0.024 +
      lumbar * 0.03 -
      drape;
    // Let the chest flow into the back across the flank instead of changing
    // depth abruptly at the seam in the high-resolution portrait.
    const relief = blendFlanks
      ? THREE.MathUtils.lerp(back, front, THREE.MathUtils.smoothstep(z / width, -0.18, 0.18))
      : z > 0
        ? front
        : back;
    positions.setZ(i, z + width * envelope * relief);
  }
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Gravity folds and diagonal tension in a football shirt. The lower front
 * hangs away from the abdomen, while underarm folds converge on the sleeve.
 * Work on existing vertices; attachment rings and topology stay unchanged. */
export function tailoredJerseySurface(geometry: THREE.BufferGeometry, width: number) {
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const panels = new Float32Array(position.count * 3).fill(1);
  for (let i = 0; i < position.count; i++) {
    const v = THREE.MathUtils.clamp(uv.getY(i), 0, 1);
    const angle = uv.getX(i) * Math.PI * 2;
    const x = position.getX(i),
      z = position.getZ(i);
    const radius = Math.hypot(x, z);
    if (radius < 0.001) continue;
    // Zero slope at the top/bottom keeps waist/neck skinning landmarks intact.
    const envelope = Math.sin(v * Math.PI) ** 2;
    const front = Math.max(0, Math.cos(angle));
    const back = Math.max(0, -Math.cos(angle));
    const lateral = Math.abs(Math.sin(angle));
    // Knitted side inserts and their raised binding follow the underarm.
    // Bake them in original section UVs, before club graphics remap the shirt.
    const panel = THREE.MathUtils.smoothstep(lateral, 0.78, 0.94);
    const binding = Math.exp(-(((lateral - 0.79) / 0.07) ** 2));
    const knit = Math.cos(angle * 16) * Math.sin(v * 44) * 0.008;
    const tint = 1 - envelope * (panel * (0.1 + knit) - binding * 0.035);
    panels.set([tint, tint, tint], i * 3);
    const belly = Math.exp(-(((v - 0.27) / 0.23) ** 2));
    const gather = Math.exp(-(((v - 0.12) / 0.13) ** 2));
    const underarm = Math.exp(-(((v - 0.7) / 0.17) ** 2)) * lateral ** 3;
    // Long drape folds follow gravity, widening towards the tucked hem.
    const pleat = Math.cos(angle * 8 + Math.sin(v * 4) * 0.55);
    const tension = Math.sin(v * 32 - lateral * 11);
    // Pull the shirt on the bias from the armpit to the opposite waist.
    // Suppress pleats across the central number panel.
    const diagonal = Math.sin(22 * v + 6 * lateral + 0.45 * Math.sin(3 * angle));
    const rib = lateral ** 2 * Math.exp(-(((v - 0.42) / 0.31) ** 2));
    const relief =
      width *
      envelope *
      (rib * (0.039 + diagonal * 0.022) +
        belly * (front * 0.036 + back * 0.011) +
        pleat * (belly * 0.015 + gather * 0.025) +
        underarm * tension * 0.022 +
        binding * 0.006 -
        panel * 0.004);
    position.setXYZ(i, x + (x / radius) * relief, position.getY(i), z + (z / radius) * relief);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(panels, 3));
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Tapered phalanges with a soft fingertip and articulated knuckle rings. */
export function anatomicalFinger(radius: number, length: number, subdivisions = 4) {
  const geometry = anatomicalSection(
    [
      { y: -length * 0.5 - radius * 0.68, width: radius * 0.14, depth: radius * 0.14 },
      { y: -length * 0.5 - radius * 0.46, width: radius * 0.58, depth: radius * 0.55 },
      { y: -length * 0.5 + radius * 0.1, width: radius * 0.86, depth: radius * 0.81 },
      { y: length * 0.12, width: radius, depth: radius * 0.95 },
      { y: length * 0.42, width: radius * 0.98, depth: radius * 0.88 },
      { y: length * 0.5 + radius * 0.5, width: radius * 0.32, depth: radius * 0.35 },
    ],
    8,
    1,
    true,
    subdivisions,
  );
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    // Root is at u=1 and the fingertip is at u=0.  Two restrained dorsal
    // knuckle pads and a tendon ridge keep fingers slender without looking
    // like four identical capsules in the portrait and hand closeups.
    const u = THREE.MathUtils.clamp(y / Math.max(0.001, length) + 0.5, 0, 1);
    const dorsal = Math.max(0, -z / Math.max(radius * 0.1, Math.abs(z)));
    const distalKnuckle = Math.exp(-(((u - 0.36) / 0.11) ** 2));
    const proximalKnuckle = Math.exp(-(((u - 0.73) / 0.12) ** 2));
    const tendon = Math.exp(-(((u - 0.57) / 0.3) ** 2)) * (1 - Math.abs(x) / (radius + 1e-6));
    const contour = dorsal * (distalKnuckle * 0.06 + proximalKnuckle * 0.075 + tendon * 0.025);
    position.setZ(i, z - radius * contour);
    position.setX(i, x * (1 + dorsal * (distalKnuckle + proximalKnuckle) * 0.035));
  }
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Fitted dorsal nail bed, merged into the existing finger material/draw. */
export function anatomicalNail(radius: number, length: number, radial = 16) {
  const geometry = new THREE.CircleGeometry(1, radial);
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    position.setXYZ(
      i,
      x * radius * 0.54,
      -length * 0.34 + y * length * 0.15,
      -radius * (0.83 + 0.03 * (1 - x * x)),
    );
    colors.set([1.05, 0.96, 0.95], i * 3);
  }
  const indices = geometry.getIndex()!;
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i);
    indices.setX(i, indices.getX(i + 2));
    indices.setX(i + 2, a);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** The ring that arm, forearm and long sleeve share, in arm radii. */
const ELBOW = [0.8, 0.81] as const;

/** Full cloth sleeve with an inset, rounded shoulder cap and the same elbow
 * ellipse as the forearm. The upper opening no longer forms a flat ledge. */
export function tailoredSleeve(length: number, radius: number, radial: number, side = 1) {
  const geometry = clothSurface(
    anatomicalSection(
      [
        { y: -length, width: radius * ELBOW[0], depth: radius * ELBOW[1] },
        { y: -length * 0.84, width: radius * 0.83, depth: radius * 0.85 },
        { y: -length * 0.55, width: radius * 0.99, depth: radius * 1.06 },
        { y: -length * 0.26, width: radius * 1.11, depth: radius * 1.12 },
        { y: -length * 0.13, width: radius * 0.97, depth: radius * 1.02 },
        { y: -length * 0.045, width: radius * 0.75, depth: radius * 0.83 },
        { y: length * 0.02, width: radius * 0.47, depth: radius * 0.54 },
        { y: length * 0.065, width: radius * 0.12, depth: radius * 0.12 },
      ],
      radial,
      1,
      "top",
    ),
    0.0012,
  );
  // Cloth folds must not separate the elbow seam from the authored forearm.
  const position = geometry.getAttribute("position");
  const shade = geometry.getAttribute("color");
  for (let i = 0; i < position.count; i++) {
    // The cloth goes on into the forearm: this end is no hem to darken.
    if (position.getY(i) < -length * 0.86) shade.setXYZ(i, 1, 1, 1);
    const cap = THREE.MathUtils.smoothstep(position.getY(i) / length, -0.25, 0.07);
    position.setX(i, position.getX(i) - side * radius * 1.55 * cap ** 3);
  }
  for (let i = 0; i <= radial; i++) {
    const angle = (i / radial) * Math.PI * 2;
    position.setXYZ(
      i,
      Math.sin(angle) * radius * ELBOW[0],
      -length,
      Math.cos(angle) * radius * ELBOW[1],
    );
  }
  refreshSurfaceNormals(geometry);
  // The lower ring joins the authored forearm's radial surface normals.
  const normal = geometry.getAttribute("normal");
  for (let i = 0; i <= radial; i++) {
    const n = new THREE.Vector3(
      position.getX(i) / (radius * ELBOW[0]) ** 2,
      0,
      position.getZ(i) / (radius * ELBOW[1]) ** 2,
    ).normalize();
    normal.setXYZ(i, n.x, 0, n.z);
  }
  return geometry;
}

/** Half width and depth of a short sleeve's opening, in upper-arm radii. */
export const SLEEVE_CUFF = [1.27, 1.42] as const;

/** A deltoid dome rolls inward into the torso. Its lower cuff retains the
 * existing upper-arm envelope and all parts merge into the same jersey draw. */
export function shoulderSleeve(length: number, radius: number, radial: number, side = 1) {
  const geometry = anatomicalSection(
    [
      // The cuff hangs open around the bicep; the cloth rests on the deltoid
      // above it and falls straight. A cuff as tight as the shoulder is wide
      // made a balloon of every sleeve.
      { y: -length * 0.48, width: radius * SLEEVE_CUFF[0], depth: radius * SLEEVE_CUFF[1] },
      { y: -length * 0.34, width: radius * 1.23, depth: radius * 1.34 },
      // The deltoid falls away in one curve. Holding full width up to the
      // joint gave every athlete the square corners of shoulder pads.
      { y: -length * 0.2, width: radius * 1.09, depth: radius * 1.17 },
      { y: -length * 0.11, width: radius * 0.93, depth: radius * 1 },
      { y: -length * 0.04, width: radius * 0.72, depth: radius * 0.8 },
      { y: length * 0.018, width: radius * 0.47, depth: radius * 0.54 },
      { y: length * 0.06, width: radius * 0.12, depth: radius * 0.12 },
    ],
    radial,
  );
  const positions = geometry.getAttribute("position");
  const armhole = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    // Bury the upper seam inside the torso instead of closing a rounded cap
    // directly above the arm pivot. The cuff and skinning pivots stay fixed.
    const cap = THREE.MathUtils.smoothstep(positions.getY(i) / length, -0.22, 0.06);
    const outer = THREE.MathUtils.clamp((side * positions.getX(i)) / radius, -1, 1);
    const capRoll = cap ** 3 * (1 - 0.23 * Math.max(0, outer) * (1 - cap));
    positions.setX(i, positions.getX(i) - side * radius * 1.55 * capRoll);
    // The curved raglan seam lies over the trapezius, rising inwards.
    const y = positions.getY(i);
    // A low lift lets the deltoid fall away from the neck; a higher one read
    // as a separate padded cap sitting beside the shirt.
    positions.setY(i, y + radius * cap * (1 - cap) * (0.2 + 0.08 * outer));
    // Contact shade where the sleeve is sewn into the armhole. It ties the
    // plain sleeve fabric to the patterned chest without another draw.
    const shade = 1 - 0.3 * THREE.MathUtils.smoothstep(cap, 0.5, 0.94);
    armhole.fill(shade, i * 3, i * 3 + 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(armhole, 3));
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** A band cut from the surface it is worn over. A fixed radius disappears as
 * soon as the garment below gets wider; this one always lies on top of it. */
export function wrappedBand(
  garment: THREE.BufferGeometry,
  centerY: number,
  height: number,
  thickness: number,
  radial: number,
) {
  const columns = Math.max(16, radial);
  const step = (Math.PI * 2) / columns;
  const position = garment.getAttribute("position");
  const faces = garment.index!;
  // Slice the garment once per height and keep the widest point each column
  // spans, so a corner of a coarse limb cannot poke through the band.
  const contour = (y: number) => {
    const reach = new Float32Array(columns);
    const raise = (column: number, r: number) => {
      const i = ((column % columns) + columns) % columns;
      reach[i] = Math.max(reach[i]!, r);
    };
    const cut: [number, number][] = [];
    for (let face = 0; face < faces.count; face += 3) {
      cut.length = 0;
      for (let edge = 0; edge < 3; edge++) {
        const a = faces.getX(face + edge);
        const b = faces.getX(face + ((edge + 1) % 3));
        const above = position.getY(a) - y;
        const below = position.getY(b) - y;
        if (above > 0 === below > 0) continue;
        const t = above / (above - below);
        cut.push([
          position.getX(a) + (position.getX(b) - position.getX(a)) * t,
          position.getZ(a) + (position.getZ(b) - position.getZ(a)) * t,
        ]);
      }
      if (cut.length !== 2) continue;
      const [[ax, az], [bx, bz]] = cut as [[number, number], [number, number]];
      const from = Math.atan2(ax, az) / step;
      let span = Math.atan2(bx, bz) / step - from;
      span -= columns * Math.round(span / columns);
      raise(Math.round(from), Math.hypot(ax, az));
      raise(Math.round(from + span), Math.hypot(bx, bz));
      const last = Math.max(from, from + span);
      // A straight cut is widest at its ends or where one column meets the next.
      for (let seam = Math.ceil(Math.min(from, from + span) - 0.5) + 0.5; seam < last; seam++) {
        const r = Math.abs(
          (ax * bz - az * bx) /
            (Math.sin(seam * step) * (bz - az) - Math.cos(seam * step) * (bx - ax)),
        );
        raise(Math.floor(seam), r);
        raise(Math.ceil(seam), r);
      }
    }
    return reach;
  };
  const bottom = contour(centerY - height / 2);
  const middle = contour(centerY);
  const top = contour(centerY + height / 2);
  // The edges tuck into the cloth so no gap shows from above or below.
  const rows = [
    [-0.5, -0.6, bottom],
    [-0.47, 1, bottom],
    [0, 1.1, middle],
    [0.47, 1, top],
    [0.5, -0.6, top],
  ] as const;
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  rows.forEach(([offset, lift, reach], row) => {
    for (let column = 0; column <= columns; column++) {
      const angle = (column % columns) * step;
      const r = reach[column % columns]! + thickness * lift;
      positions.push(Math.sin(angle) * r, centerY + offset * height, Math.cos(angle) * r);
      uvs.push(column / columns, row / (rows.length - 1));
      if (row === 0 || column === columns) continue;
      const a = (row - 1) * (columns + 1) + column;
      const b = a + columns + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  });
  const band = new THREE.BufferGeometry();
  band.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  band.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  band.setIndex(index);
  band.userData["surfaceSeams"] = rows.map((_, row) => [
    row * (columns + 1),
    row * (columns + 1) + columns,
  ]);
  refreshSurfaceNormals(band);
  return band;
}

const bootWidthFinish = (x: number, z: number, height: number, side: number) => {
  const medial = THREE.MathUtils.clamp((-side * x) / (height * 0.65), 0, 1);
  const outer = THREE.MathUtils.clamp((side * x) / (height * 0.65), 0, 1);
  const arch = Math.exp(-(((z + 0.025) / 0.16) ** 2));
  const toe = Math.exp(-(((z - 0.42) / 0.15) ** 2));
  // A heel is two thirds as wide as the ball of the foot. The ground envelope is
  // not, and lofted straight from it the counter looked like a ball from behind.
  const heel = Math.exp(-(((z + 0.21) / 0.12) ** 2));
  return 1 - arch * medial * 0.14 + toe * medial * 0.035 - toe * outer * 0.055 - heel * 0.24;
};

/** Height on the handed upper, used only while constructing its details. */
export function footballBootUpperY(
  length: number,
  height: number,
  x: number,
  z: number,
  side: number,
) {
  const section = bootCrossSectionAt(z / length);
  let authoredX = x;
  for (let pass = 0; pass < 3; pass++)
    authoredX = x / bootWidthFinish(authoredX, z / length, height, side);
  const normalizedX = authoredX / Math.max(0.0001, section.width * height);
  return (
    height *
    (-section.centerDepth + section.depth * Math.sqrt(Math.max(0, 1 - normalizedX * normalizedX)))
  );
}

/** The heel counter stands on the sole and turns round behind the foot. The
 * ground envelope ends in one small ring there: lofted as it is, it closed the
 * upper with a flat disc hanging clear of the plate. */
const HEEL_COUNTER = [
  { z: -0.3, width: 0.03, depth: 0.24, centerDepth: 0.38 },
  { z: -0.293, width: 0.24, depth: 0.32, centerDepth: 0.32 },
  { z: -0.262, width: 0.43, depth: 0.41, centerDepth: 0.23 },
] as const;

/** A continuous last with a fitted heel, instep and flattened toe box. */
export function footballBoot(
  length: number,
  height: number,
  radial = 12,
  sole = false,
  subdivisions?: number,
  side: -1 | 1 = 1,
) {
  const geometry = anatomicalSection(
    [...(sole ? [FOOTBALL_BOOT_PROFILE[0]] : HEEL_COUNTER), ...FOOTBALL_BOOT_PROFILE.slice(1)].map(
      (section) => ({
        y: section.z * length,
        width: section.width * height,
        depth: height * (sole ? 0.045 : section.depth),
        centerDepth: height * (sole ? 0.64 : section.centerDepth),
      }),
    ),
    radial,
    1,
    true,
    subdivisions,
  );
  geometry.rotateX(Math.PI / 2);
  if (!sole) {
    // A football last is handed: inset the medial arch, retain the lateral
    // forefoot and give the hallux side a fuller toe shoulder. Heel/toe sole
    // contact landmarks stay on the shared FOOTBALL_BOOT_PROFILE envelope.
    const positions = geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i),
        z = positions.getZ(i) / length;
      positions.setX(i, x * bootWidthFinish(x, z, height, side));
      // The upper rests inside the sole band. Hermite depth transitions at
      // the instep must not push leather through the ground-contact envelope.
      positions.setY(i, Math.max(positions.getY(i), -height * 0.64));
    }
    refreshSurfaceNormals(geometry);
  }
  return geometry;
}

/** A continuous padded tongue lies between the lacing rails, tracking the
 * actual instep down to the toe panel rather than reading as a bulging pill. */
export function footballBootTongue(length: number, height: number, side: -1 | 1) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const sections = [
    [-0.105, 0.15, 0.042],
    [-0.035, 0.23, 0.047],
    [0.07, 0.225, 0.041],
    [0.18, 0.2, 0.029],
    [0.29, 0.13, 0.016],
    [0.34, 0.065, 0.003],
  ] as const;
  for (let row = 0; row < sections.length; row++) {
    const [along, width, lift] = sections[row]!;
    const z = along * length;
    for (const flank of [-1, 0, 1]) {
      const x = width * flank * height;
      positions.push(
        x,
        footballBootUpperY(length, height, x, z, side) + height * (flank ? 0.005 : lift),
        z,
      );
      uv.push(0.5 + flank * width * 0.3, (along + 0.3) / 0.91);
    }
    if (row === 0) continue;
    const prev = (row - 1) * 3;
    for (const a of [prev, prev + 1]) indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Mirrored moulded studs. Axial offsets follow a boot last, not a rectangular
 * grid. Their bases intersect the sole and tips fit inside its turf clearance. */
export function footballBootStuds(length: number, height: number, side: -1 | 1) {
  const lowerPlate = -height * 0.685;
  const depth = Math.min(0.006, height * 0.07);
  const inset = height * 0.08;
  return (
    [
      [-0.36, 0.43, 0.115, 0.82],
      [0.37, 0.34, 0.102, 0.68],
      [-0.41, 0.16, 0.093, 0.78],
      [0.4, 0.06, 0.086, 0.68],
      [0.08, -0.21, 0.12, 1],
    ] as const
  ).map(([x, z, radius, projection]) => ({
    x: x * height * side,
    y: lowerPlate + (inset - depth * projection) / 2,
    z: z * length,
    radius: radius * height,
    height: inset + depth * projection,
  }));
}

/** Scalp follows the forehead, temples and nape instead of a uniform cap
 * that descends over the eyes. Same geometry is used in both player LODs. */
export function scalpGeometry(radius: number, radial = 14, rows = 10) {
  const geometry = new THREE.SphereGeometry(radius, radial, rows, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const positions = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let index = 0; index < positions.count; index++) {
    const angle = uv.getX(index) * Math.PI * 2;
    const theta = (1 - uv.getY(index)) * Math.PI * (0.48 - 0.13 * Math.sin(angle));
    positions.setXYZ(
      index,
      -radius * Math.cos(angle) * Math.sin(theta),
      radius * Math.cos(theta),
      radius * Math.sin(angle) * Math.sin(theta),
    );
  }
  refreshSurfaceNormals(geometry);
  return geometry;
}

export type LimbProfile = "upperArm" | "forearm" | "thigh" | "calf";

function smoothRingSeams(geometry: THREE.BufferGeometry, radial: number) {
  const normal = geometry.getAttribute("normal");
  const rows = Math.floor(geometry.getAttribute("position").count / (radial + 1));
  const n = new THREE.Vector3();
  for (let row = 0; row < rows; row++) {
    const a = row * (radial + 1),
      b = a + radial;
    n.set(
      normal.getX(a) + normal.getX(b),
      normal.getY(a) + normal.getY(b),
      normal.getZ(a) + normal.getZ(b),
    ).normalize();
    normal.setXYZ(a, n.x, n.y, n.z);
    normal.setXYZ(b, n.x, n.y, n.z);
  }
}

/**
 * Muscles of a footballer's limbs as swellings and furrows of one surface:
 * height, position along the limb, its spread, bearing from the front (positive
 * towards the other leg) and its spread. Height is a fraction of the limb
 * radius, bearings are radians. Without them a bare leg was a lit tube.
 */
type Muscle = readonly [number, number, number, number, number];
const BACK = Math.PI;
const MUSCLES: Record<LimbProfile, readonly Muscle[]> = {
  thigh: [
    [0.153, 0.5, 0.24, 0, 0.9],
    [0.056, 0.5, 0.24, BACK, 0.9],
    [0.09, 0.45, 0.22, 1.57, 0.6],
    [0.067, 0.45, 0.22, -1.57, 0.6],
    [0.137, 0.42, 0.22, -1.05, 0.5],
    [0.088, 0.77, 0.1, -0.78, 0.36],
    [0.165, 0.82, 0.08, 0.8, 0.42],
    [0.103, 0.5, 0.24, 0, 0.36],
    [-0.091, 0.86, 0.06, 0, 0.3],
    [-0.062, 0.56, 0.24, 0.5, 0.17],
    [-0.088, 0.5, 0.3, 1.45, 0.28],
    [0.117, 0.46, 0.24, BACK - 0.5, 0.42],
    [0.118, 0.46, 0.24, BACK + 0.5, 0.42],
    [0.067, 0.89, 0.07, BACK - 0.75, 0.25],
    [0.069, 0.89, 0.07, BACK + 0.75, 0.25],
  ],
  calf: [
    [0.259, 0.36, 0.18, BACK, 0.9],
    [0.037, 0.28, 0.15, -0.6, 0.32],
    [0.016, 0.46, 0.24, 0.02, 0.2],
    [-0.095, 0.44, 0.22, 0.55, 0.32],
    [0.079, 0.36, 0.1, BACK - 0.9, 0.46],
    [0.041, 0.28, 0.09, BACK + 0.9, 0.44],
    [-0.134, 0.36, 0.14, BACK, 0.24],
    [0.05, 0.57, 0.09, BACK - 1.2, 0.35],
    [0.045, 0.56, 0.09, BACK + 1.2, 0.35],
    [-0.05, 0.8, 0.12, BACK - 0.7, 0.28],
    [-0.05, 0.8, 0.12, BACK + 0.7, 0.28],
  ],
  upperArm: [
    [0.132, 0.47, 0.2, 0, 0.9],
    [0.147, 0.45, 0.2, BACK, 0.9],
    [0.03, 0.28, 0.18, 1.57, 0.6],
    [0.03, 0.28, 0.18, -1.57, 0.6],
    [0.147, 0.52, 0.18, 0, 0.55],
    [-0.058, 0.6, 0.2, 1.35, 0.24],
    [-0.058, 0.6, 0.2, -1.35, 0.24],
    [0.058, 0.44, 0.18, BACK + 0.5, 0.45],
    [-0.029, 0.74, 0.1, BACK, 0.4],
  ],
  forearm: [
    [0.065, 0.36, 0.2, 0, 0.9],
    [0.058, 0.36, 0.2, BACK, 0.9],
    [0.037, 0.33, 0.18, 1.57, 0.6],
    [0.04, 0.33, 0.18, -1.57, 0.6],
    [0.101, 0.17, 0.12, -0.95, 0.5],
    [0.082, 0.25, 0.15, 0.95, 0.5],
    [0.072, 0.25, 0.15, BACK + 0.8, 0.45],
    [-0.063, 0.32, 0.18, 0.05, 0.25],
    [-0.042, 0.4, 0.2, BACK, 0.22],
  ],
};
/** The knee belongs to both segments: position counts from the joint itself, so
 * the last ring of the thigh and the first of the shin stay the same ring. */
const KNEE: readonly Muscle[] = [
  [0.136, 0, 0.08, 0, 0.42],
  [-0.08, 0.015, 0.05, 0.95, 0.28],
  [-0.08, 0.015, 0.05, -0.95, 0.28],
  [0.07, 0.13, 0.05, 0, 0.26],
  [-0.072, 0, 0.09, BACK, 0.45],
];

/** How far the muscles lift the surface, and how deep the furrows are there. */
function muscleRelief(muscles: readonly Muscle[], u: number, bearing: number) {
  let relief = 0,
    furrow = 0;
  for (const [height, at, along, towards, around] of muscles) {
    if (Math.abs(u - at) > along * 2.4) continue;
    const turn = Math.abs(bearing - towards) % (Math.PI * 2);
    const apart = Math.min(turn, Math.PI * 2 - turn);
    const part = height * Math.exp(-(((u - at) / along) ** 2) - (apart / around) ** 2);
    relief += part;
    furrow += Math.min(0, part);
  }
  return [relief, furrow] as const;
}

/** Shared tapered anatomy for both skinned and instanced players. The pivot
 * is at the proximal joint and the segment extends down to -length.
 * Skinned ends share blended rings. Rigid instances need rounded, overlapping
 * ends so bending two independent segments cannot expose a hole at the joint. */
export function anatomicalLimb(
  kind: LimbProfile,
  length: number,
  radius: number,
  radial = 12,
  rigidEnds = false,
  subdivisions?: number,
  side: -1 | 1 = 1,
) {
  const profiles: Record<LimbProfile, readonly [number, number, number][]> = {
    upperArm: [
      [0, 1.05, 0.96],
      [0.24, 1.1, 1.02],
      [0.55, 0.98, 1.06],
      [0.84, 0.79, 0.82],
      [1, ...ELBOW],
    ],
    forearm: [
      [0, ...ELBOW],
      [0.2, 0.846, 0.84],
      [0.46, 0.775, 0.733],
      [0.8, 0.59, 0.51],
      [1, 0.55, 0.43],
    ],
    thigh: [
      [0, 1.18, 1.12],
      [0.24, 1.22, 1.16],
      [0.52, 1.08, 1.13],
      [0.85, 0.82, 0.87],
      [1, 0.75, 0.8],
    ],
    calf: [
      [0, 0.75, 0.8],
      [0.24, 0.8, 0.88],
      [0.36, 0.856, 0.955],
      [0.7, 0.54, 0.62],
      [1, 0.42, 0.52],
    ],
  };
  const profile = profiles[kind];
  const first = profile[0]!;
  const last = profile[profile.length - 1]!;
  // Upper segments already meet the clothed pelvis/shoulder. Only the lower
  // segment needs a proximal overlap; extending the thigh above its pivot
  // would expose skin through the top of the shorts.
  const proximalCap = kind === "forearm" || kind === "calf";
  const rings = rigidEnds
    ? [
        ...(proximalCap
          ? [
              [-0.12, first[1] * 0.04, first[2] * 0.04],
              [-0.08, first[1] * 0.62, first[2] * 0.62],
            ]
          : []),
        ...profile,
        [1.08, last[1] * 0.62, last[2] * 0.62],
        [1.12, last[1] * 0.04, last[2] * 0.04],
      ]
    : profile;
  const geometry = anatomicalSection(
    rings.map(([u, w, d]) => ({ y: -length * u, width: radius * w, depth: radius * d })).reverse(),
    radial,
    1,
    rigidEnds,
    subdivisions,
  );
  const position = geometry.getAttribute("position");
  const complexion = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const u = -position.getY(i) / length;
    const envelope = Math.sin(THREE.MathUtils.clamp(u, 0, 1) * Math.PI) ** 2;
    const x = position.getX(i),
      z = position.getZ(i);
    const front = z >= 0 ? 1 : -1;
    // Pigment and soft tissue vary around knees, elbows and the inner arm.
    // Bake subtle linear multipliers into the existing surface; every saved
    // skin tone keeps its identity, and the endpoints remain seam-compatible.
    const joint = Math.exp(-(((u - 0.83) / 0.16) ** 2));
    const upperJoint = Math.exp(-(((u - 0.12) / 0.14) ** 2));
    const warmth = envelope * (joint * 0.042 + upperJoint * 0.018 + (front < 0 ? 0.014 : 0));
    const crease =
      envelope *
      (joint * (front < 0 ? 0.036 : 0.016) +
        (kind === "calf" && front < 0 ? upperJoint * 0.032 : 0) +
        (kind === "forearm" && front > 0 ? upperJoint * 0.028 : 0));
    complexion.set([1 - crease, 1 - warmth - crease, 1 - warmth * 1.35 - crease], i * 3);
    const around = Math.hypot(x, z);
    if (around < radius * 0.1) continue;
    const bearing = Math.atan2(-x * side, z);
    const [muscle, dip] = muscleRelief(MUSCLES[kind], u, bearing);
    const [knee, hollow] =
      kind === "thigh" || kind === "calf"
        ? muscleRelief(KNEE, kind === "thigh" ? u - 1 : u, bearing)
        : [0, 0];
    // Nothing of a muscle reaches the joints: both segments end on one ring.
    const ends =
      THREE.MathUtils.smoothstep(u, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(u, 0.93, 1));
    const swell = 1 + ((muscle * ends + knee) * radius) / around;
    // The Achilles tendon turns back into the heel. A leg that came straight
    // down into the boot left the counter behind it like a slipper.
    const tendon =
      kind === "calf" && front < 0
        ? (radius * 0.36 * z * THREE.MathUtils.smoothstep(u, 0.84, 1.03)) / around
        : 0;
    position.setXYZ(i, x * swell, position.getY(i), z * swell + tendon);
    // A furrow holds shade that no lamp of the stadium reaches.
    const shade = 1 + (dip * ends + hollow) * 1.5;
    for (let c = 0; c < 3; c++) complexion[i * 3 + c]! *= shade;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(complexion, 3));
  refreshSurfaceNormals(geometry);
  smoothRingSeams(geometry, radial);
  if (rigidEnds) return geometry;
  // Both segments of a joint end on this ring. Its normals come from the ring
  // alone: taken from the faces on either side, they drew a line across it.
  const normals = geometry.getAttribute("normal");
  const rows = geometry.getAttribute("position").count / (radial + 1);
  for (const row of [0, rows - 1])
    for (let step = 0; step <= radial; step++) {
      const from = row * (radial + 1);
      const next = from + ((step + 1) % radial),
        last = from + ((step + radial - 1) % radial);
      const x = position.getZ(last) - position.getZ(next),
        z = position.getX(next) - position.getX(last);
      const size = Math.hypot(x, z);
      normals.setXYZ(from + step, x / size, 0, z / size);
    }
  return geometry;
}

/** A fitted, rear-facing ink patch sampled from the same sculpted forearm
 * surface. The angular limits keep a tattoo from reading as a bracelet, and
 * the small normal offset prevents z-fighting without changing the limb. */
export function forearmTattooSurface(
  length: number,
  radius: number,
  radial = 12,
  side: -1 | 1 = 1,
) {
  // Sample the same medial/lateral relief as the owning forearm. Otherwise a
  // right-side tattoo follows the left-side surface after the mirrored
  // flexor anatomy is applied.
  const arm = anatomicalLimb("forearm", length, radius, radial, false, undefined, side);
  const sourcePosition = arm.getAttribute("position") as THREE.BufferAttribute;
  const sourceNormal = arm.getAttribute("normal") as THREE.BufferAttribute;
  const sourceRows = sourcePosition.count / (radial + 1);
  const rows = 16;
  const columns = 16;
  const startY = -length * 0.82;
  const endY = -length * 0.24;
  const center = Math.PI + side * 0.11;
  const halfArc = 0.98;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const value = (
    attribute: THREE.BufferAttribute,
    y: number,
    angle: number,
    component: "x" | "y" | "z",
  ) => {
    let row = 0;
    while (row < sourceRows - 2 && sourcePosition.getY((row + 1) * (radial + 1)) < y) row++;
    const lowY = sourcePosition.getY(row * (radial + 1));
    const highY = sourcePosition.getY((row + 1) * (radial + 1));
    const rowT = THREE.MathUtils.clamp((y - lowY) / Math.max(1e-6, highY - lowY), 0, 1);
    const ringPosition = THREE.MathUtils.clamp(angle / (Math.PI * 2), 0, 1) * radial;
    const ring = Math.min(radial - 1, Math.floor(ringPosition));
    const ringT = ringPosition - ring;
    const get = (r: number, c: number) => {
      const index = r * (radial + 1) + c;
      return component === "x"
        ? attribute.getX(index)
        : component === "y"
          ? attribute.getY(index)
          : attribute.getZ(index);
    };
    const low = THREE.MathUtils.lerp(get(row, ring), get(row, ring + 1), ringT);
    const high = THREE.MathUtils.lerp(get(row + 1, ring), get(row + 1, ring + 1), ringT);
    return THREE.MathUtils.lerp(low, high, rowT);
  };

  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    const y = THREE.MathUtils.lerp(startY, endY, v);
    for (let column = 0; column <= columns; column++) {
      const u = column / columns;
      const angle = center - halfArc + u * halfArc * 2;
      const normal = new THREE.Vector3(
        value(sourceNormal, y, angle, "x"),
        value(sourceNormal, y, angle, "y"),
        value(sourceNormal, y, angle, "z"),
      ).normalize();
      positions.push(
        value(sourcePosition, y, angle, "x") + normal.x * 0.0012,
        value(sourcePosition, y, angle, "y") + normal.y * 0.0012,
        value(sourcePosition, y, angle, "z") + normal.z * 0.0012,
      );
      uvs.push(u, v);
    }
  }
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  arm.dispose();
  const patch = new THREE.BufferGeometry();
  patch.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  patch.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  patch.setIndex(indices);
  patch.computeVertexNormals();
  return patch;
}

/** Cloth samples the already sculpted limb, including its muscle bulges.
 * Interpolate the opening ring so every sock height stays fitted to the calf. */
export function fittedLimbCover(
  kind: LimbProfile,
  length: number,
  radius: number,
  radial: number,
  from: number,
  offset = 0.002,
  to = 1.035,
  subdivisions?: number,
  side: -1 | 1 = 1,
) {
  const limb = anatomicalLimb(kind, length, radius, radial, false, subdivisions, side);
  const source = limb.getAttribute("position");
  const rows = source.count / (radial + 1);
  const opening = -length * from;
  const bottom = -length * to;
  const heights = [bottom];
  for (let row = 0; row < rows; row++) {
    const y = source.getY(row * (radial + 1));
    if (y < opening - 1e-6 && y > bottom + 1e-6) heights.push(y);
  }
  heights.push(opening);
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (const y of heights) {
    let lower = 0;
    while (lower < rows - 2 && source.getY((lower + 1) * (radial + 1)) < y) lower++;
    const aY = source.getY(lower * (radial + 1));
    const bY = source.getY((lower + 1) * (radial + 1));
    const t = THREE.MathUtils.clamp((y - aY) / (bY - aY), 0, 1);
    for (let side = 0; side <= radial; side++) {
      const a = lower * (radial + 1) + side,
        b = a + radial + 1;
      const x = THREE.MathUtils.lerp(source.getX(a), source.getX(b), t);
      const z = THREE.MathUtils.lerp(source.getZ(a), source.getZ(b), t);
      const r = Math.max(1e-6, Math.hypot(x, z));
      positions.push(x + (x / r) * offset, y, z + (z / r) * offset);
      uv.push(side / radial, (y - bottom) / (opening - bottom));
    }
  }
  for (let row = 0; row < heights.length - 1; row++)
    for (let side = 0; side < radial; side++) {
      const a = row * (radial + 1) + side,
        b = a + radial + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  limb.dispose();
  const cover = new THREE.BufferGeometry();
  cover.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  cover.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  cover.setIndex(indices);
  cover.userData["surfaceSeams"] = heights.map((_, row) => [
    row * (radial + 1),
    row * (radial + 1) + radial,
  ]);
  refreshSurfaceNormals(cover);
  return cover;
}

/** Straight cloth trousers: they hang from the seat, clear the knee and break
 * on the shoe. Cut from the limb itself they showed every muscle, like tights. */
export function trouserLeg(
  kind: "thigh" | "calf",
  length: number,
  radius: number,
  radial: number,
): THREE.BufferGeometry {
  const rings =
    kind === "thigh"
      ? [
          [1.03, 1, 1.05],
          [0.7, 1.1, 1.15],
          [0.42, 1.22, 1.24],
          // Its open end starts inside the seat.
          [0.2, 1.2, 1.22],
          [0, 0.98, 1],
        ]
      : [
          [1.02, 0.86, 1.04],
          [0.75, 0.86, 1.01],
          [0.35, 0.95, 1.06],
          [0, 1, 1.05],
        ];
  return clothSurface(
    anatomicalSection(
      rings.map(([u, width, depth]) => ({
        y: -length * u!,
        width: radius * width!,
        depth: radius * depth!,
      })),
      radial,
      1,
      false,
    ),
    0.0016,
  );
}

/** Continuous skin under the cuff, inset only where the garment covers it. */
export function footballThigh(
  length: number,
  radius: number,
  radial: number,
  subdivisions?: number,
  side: -1 | 1 = 1,
) {
  const geometry = fittedLimbCover(
    "thigh",
    length,
    radius,
    radial,
    0,
    0,
    1.035,
    subdivisions,
    side,
  );
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const inset = 0.72 + 0.28 * THREE.MathUtils.smoothstep(-position.getY(i) / length, 0, 0.4);
    position.setX(i, position.getX(i) * inset);
    position.setZ(i, position.getZ(i) * inset);
  }
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Libera as geometrias criadas pelo merge (materiais são compartilhados). */
export function disposeRigMeshes(meshes: RigMesh[]): void {
  for (const mesh of meshes) mesh.geometry.dispose();
}

/** Conta malhas de um rig mesclado (usado em teste de orçamento). */
export function countRigMeshes(meshes: RigMesh[]): number {
  return meshes.length;
}
