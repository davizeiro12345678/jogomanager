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
import { FOOTBALL_BOOT_PROFILE } from "./boot-profile";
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

const smooth = THREE.MathUtils.smoothstep;
const bell = (value: number, centre: number, width: number) =>
  Math.exp(-(((value - centre) / width) ** 2));

/** The two cords that run from behind the ears to the notch of the breastbone,
 * the larynx between them, the trapezius that opens into the shoulders and the
 * furrow of the nape: one surface, with the shade the jaw and collar cast. */
export function neckSurface(
  geometry: THREE.BufferGeometry,
  radius: number,
  length: number,
  // A bare section keeps its breadth; under a head it spreads into the shoulders.
  spread = false,
) {
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  // A ridge thinner than the columns are apart breaks up into dents.
  const uv = geometry.getAttribute("uv");
  const fine = Math.max(0.25, uv.getX(1) * 5);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i) / length,
      z = position.getZ(i);
    const bearing = Math.abs(Math.atan2(x, z + radius * 0.12));
    const visible = smooth(y, -0.1, 0.1);
    const cord = 0.2 + 1.5 * Math.max(0, y) ** 1.1;
    const hollow =
      bell(bearing, cord + 0.6, 0.32) * bell(y, 0.18, 0.26) * 0.07 +
      bell(bearing, cord * 0.45, fine * 0.8) * bell(y, 0.3, 0.3) * 0.055 +
      bell(bearing, Math.PI, 0.16) * bell(y, 0.75, 0.5) * 0.06;
    const lift =
      bell(bearing, cord, fine) * (1 - 0.6 * smooth(y, 0.5, 1)) * 0.085 +
      bell(bearing, 0, fine * 1.2) * (bell(y, 0.62, 0.13) * 0.1 + bell(y, 0.36, 0.09) * 0.045) +
      bell(bearing, 2, 0.6) * Math.max(0, 1 - y / 0.75) ** 2 * 0.2 +
      bell(bearing, 2.7, 0.28) * bell(y, 0.7, 0.5) * 0.05 -
      hollow;
    const reach = Math.max(radius * 0.1, Math.hypot(x, z));
    const scale = 1 + (visible * lift * radius) / reach;
    if (spread) position.setX(i, x * scale);
    position.setZ(i, z * scale);
    const shade =
      1 -
      hollow * 1.7 -
      0.2 * (1 - smooth(y, -0.05, 0.22)) -
      smooth(y, 0.55, 1.1) * (0.12 + 0.12 * bell(bearing, 0, 1));
    colors.set([shade, shade * (0.94 + 0.06 * shade), shade * (0.9 + 0.1 * shade)], i * 3);
  }
  // Turn the diagonals where a cord would cross them: there its crest broke into steps.
  const index = geometry.getIndex()!;
  const radial = Math.round(1 / uv.getX(1));
  const across = (i: number) => Math.abs(position.getX(i));
  for (let i = 0; i < index.count - radial * 6; i += 6) {
    const a = index.getX(i),
      b = index.getX(i + 2);
    if (b - a !== radial + 1 || across(a + 1) <= across(a) !== position.getZ(a) < 0) continue;
    index.setX(i + 2, b + 1);
    index.setX(i + 3, a);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** The ball of the thumb, the heel of the hand, the creases between them and, on
 * the back, a tendon to every knuckle. The knuckle pivots do not move. */
export function palmSurface(
  geometry: THREE.BufferGeometry,
  radius: number,
  side: number,
  wrist?: { width: number; depth: number },
) {
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    let x = position.getX(i),
      z = position.getZ(i);
    const y = position.getY(i) / radius;
    // The palm is a squared section and the forearm an ellipse. Meeting them
    // directly left four corners standing proud of the wrist as a step.
    const t = wrist ? smooth(y, -0.5, -0.04) : 0;
    const reach = wrist ? Math.hypot(x / wrist.width, z / wrist.depth) : 0;
    if (t > 0 && reach > 1e-4) {
      const scale = THREE.MathUtils.lerp(1, 1 / reach, t);
      x *= scale;
      z *= scale;
    }
    const across = (x * side) / radius;
    const envelope = Math.sin(Math.min(1, Math.max(0, (y + 1.6) / 1.7)) * Math.PI);
    const palmar = smooth(z / radius, -0.12, 0.12);
    const thenar = bell(y, -0.56, 0.36) * smooth(across, 0.02, 0.5);
    const heel = bell(across, -0.45, 0.26) * bell(y, -0.6, 0.5);
    // Four tendons run apart from the wrist to the knuckles.
    const spread = 0.12 + 0.215 * smooth(-y, 0, 1.2);
    const nearest = across / spread - 0.5;
    const tendon = bell(nearest - Math.round(nearest), 0, 0.22) * bell(y, -0.95, 0.4);
    const life = bell(across, 0.3 - 0.55 * (y + 0.95) ** 2, 0.045) * bell(y, -0.8, 0.4);
    const line = bell(y, -1.04 + across * 0.16, 0.035) * bell(across, -0.1, 0.5);
    const crease = palmar * (life + line);
    z +=
      radius *
      envelope *
      (palmar * (thenar * (wrist ? 0.2 : 0.06) + heel * 0.08 - bell(across, 0, 0.25) * 0.04) -
        (1 - palmar) * tendon * 0.05 -
        crease * 0.03);
    if (wrist) x += side * radius * thenar * (0.1 + 0.05 * palmar);
    position.setXYZ(i, x, position.getY(i), z);
    const shade = 1 - crease * 0.22 - palmar * bell(y, -1.5, 0.13) * 0.16;
    colors.set([shade + palmar * 0.03, shade, shade], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Lightens what faces the palm. `radius` marks a palm, which fades to the wrist. */
export function palePalm(geometry: THREE.BufferGeometry, pale: number, radius?: number) {
  const color = geometry.getAttribute("color"),
    normal = geometry.getAttribute("normal");
  for (let i = 0; i < color.count; i++) {
    const wrist = radius
      ? smooth(-geometry.getAttribute("position").getY(i) / radius, 0.05, 0.5)
      : 1;
    const lift = pale * wrist * smooth(normal.getZ(i), -0.1, 0.6);
    color.setXYZ(
      i,
      color.getX(i) * (1 + lift),
      color.getY(i) * (1 + lift * 1.05),
      color.getZ(i) * (1 + lift * 1.15),
    );
  }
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

/** Two phalanges and a pad: narrow at the waist of each bone, wide at the joints,
 * the last one bent a little to the palm. The root runs on into the hand, so
 * the knuckle stands over the palm instead of a peg standing in it. */
export function anatomicalFinger(radius: number, length: number, subdivisions = 4) {
  const end = length * 0.5;
  const geometry = anatomicalSection(
    (
      [
        [-end - radius * 0.62, 0.16, 0.14],
        [-end - radius * 0.36, 0.6, 0.5],
        [-end + radius * 0.45, 0.84, 0.76],
        [-length * 0.2, 0.86, 0.82],
        [length * 0.02, 0.98, 0.94],
        [length * 0.27, 0.96, 0.95],
        [end + radius * 0.2, 1.02, 0.98],
        [end + radius * 2.5, 0.5, 0.1],
      ] as const
    ).map(([y, width, depth]) => ({ y, width: radius * width, depth: radius * depth })),
    10,
    1,
    "bottom",
    subdivisions,
  );
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    const u = position.getY(i) / length + 0.5;
    const back = smooth(-z / radius, -0.2, 0.6);
    const joint = bell(u, 0.24, 0.05) + bell(u, 0.53, 0.06);
    const knuckle = bell(u, 1.03, 0.12);
    const pad = (1 - back) * bell(u, 0.08, 0.12);
    // The last joint gives towards the palm; the knuckle stands over the back.
    const bend = Math.max(0, 0.36 - u) ** 2 * length * 0.62;
    position.setX(i, x * (1 + joint * 0.05));
    position.setZ(
      i,
      z +
        bend +
        radius * (pad * 0.12 - back * (joint * 0.07 + knuckle * 0.1) + (1 - back) * joint * -0.06),
    );
    const shade = 1 - joint * (0.09 + 0.12 * (1 - back));
    const flush = back * joint * 0.05 + pad * 0.04;
    colors.set([shade + flush * 0.6, shade - flush, shade - flush], i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  refreshSurfaceNormals(geometry);
  return geometry;
}

/** Fitted dorsal nail, merged into the existing finger material/draw. */
export function anatomicalNail(radius: number, length: number, radial = 16) {
  const geometry = new THREE.CircleGeometry(1, radial);
  const position = geometry.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    // A rounded square, curved across as the finger is and bent as its tip is.
    const x = Math.sign(position.getX(i)) * Math.abs(position.getX(i)) ** 0.7,
      y = Math.sign(position.getY(i)) * Math.abs(position.getY(i)) ** 0.7;
    const along = -length * 0.5 + radius * (0.55 + y * 0.6);
    const bend = Math.max(0, -0.14 - along / length) ** 2 * length * 0.62;
    position.setXYZ(
      i,
      -x * radius * 0.56,
      along,
      bend - radius * (0.88 - 0.24 * x * x - (y < 0 ? 0.16 * y * y : 0)),
    );
    // Pale at the free edge, and in shade where the skin folds over its root.
    const tone = y < -0.75 ? 1.4 : 1.2;
    colors.set([tone, tone * 0.92, tone * 0.92], i * 3);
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

/** A deltoid dome rolls inward into the torso; the cloth falls straight from it
 * and keeps a finger of air over whatever arm is underneath. */
export function shoulderSleeve(length: number, radius: number, radial: number, side: -1 | 1 = 1) {
  const geometry = anatomicalSection(
    [
      // Widest over the deltoid. Wider at the cuff than at the shoulder, every
      // sleeve was a balloon.
      { y: -length * 0.5, width: radius, depth: radius * 1.09 },
      { y: -length * 0.34, width: radius * 1.03, depth: radius * 1.1 },
      // The deltoid falls away in one curve. Holding full width up to the
      // joint gave every athlete the square corners of shoulder pads.
      { y: -length * 0.2, width: radius * 1.02, depth: radius * 1.08 },
      { y: -length * 0.11, width: radius * 0.86, depth: radius * 0.97 },
      { y: -length * 0.04, width: radius * 0.6, depth: radius * 0.78 },
      { y: length * 0.018, width: radius * 0.4, depth: radius * 0.54 },
      { y: length * 0.06, width: radius * 0.12, depth: radius * 0.12 },
    ],
    radial,
  );
  const positions = geometry.getAttribute("position");
  const armhole = new Float32Array(positions.count * 3);
  const arm = anatomicalLimb("upperArm", length, radius, radial, false, undefined, side);
  const skin = arm.getAttribute("position");
  arm.dispose();
  for (let i = 0; i < positions.count; i++) {
    const column = i % (radial + 1);
    let row = column;
    while (row + radial + 1 < skin.count && skin.getY(row) < positions.getY(i)) row += radial + 1;
    const reach = Math.hypot(positions.getX(i), positions.getZ(i));
    // The caps close the tube; only its wall has an arm to clear, left or right.
    const bare = THREE.MathUtils.smoothstep(-positions.getY(i) / length, 0.26, 0.42);
    if (reach > radius && bare > 0) {
      const wide = (at: number) => Math.hypot(skin.getX(at), skin.getZ(at));
      const under = Math.max(wide(row), wide(row + radial - 2 * column));
      const clear = 1 + bare * Math.max(0, (under + 0.0045) / reach - 1);
      positions.setX(i, positions.getX(i) * clear);
      positions.setZ(i, positions.getZ(i) * clear);
    }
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
    positions.setY(i, y + radius * cap * (1 - cap) * 0.08);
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

/** The upper from the toe to the ankle. Upright sections as far as the instep;
 * from there they fan about the throat, so the last one is the collar and the
 * heel stands up behind it. Each row: where the section starts on top and ends
 * below or behind (z over the length, y over the height), its half width on the
 * outer and the inner side, and how square it is above and below. */
const BOOT_LAST = [
  [0.607, -0.49, 0.607, -0.494, 0.002, 0.002, 1, 1],
  [0.597, -0.4, 0.597, -0.57, 0.19, 0.23, 0.75, 0.5],
  [0.555, -0.325, 0.555, -0.585, 0.35, 0.4, 0.85, 0.5],
  [0.48, -0.26, 0.48, -0.59, 0.51, 0.555, 0.9, 0.45],
  [0.375, -0.17, 0.36, -0.59, 0.625, 0.645, 0.95, 0.45],
  [0.275, -0.05, 0.24, -0.59, 0.69, 0.68, 1, 0.45],
  [0.2, 0.09, 0.1, -0.55, 0.575, 0.53, 1, 0.45],
  [0.17, 0.2, -0.06, -0.51, 0.51, 0.47, 1, 0.45],
  [0.16, 0.27, -0.2, -0.565, 0.5, 0.5, 1, 0.5],
  [0.16, 0.28, -0.285, -0.555, 0.48, 0.49, 1, 0.6],
  [0.16, 0.285, -0.3, -0.34, 0.48, 0.49, 1, 0.85],
  [0.162, 0.29, -0.262, -0.05, 0.49, 0.49, 1, 1],
  [0.165, 0.29, -0.205, 0.23, 0.5, 0.5, 1, 1],
  [0.135, 0.21, -0.16, 0.13, 0.4, 0.4, 1, 1],
] as const;

type BootSection = [number, number, number, number, number, number, number, number];
const bootSectionAt: BootSection = [0, 0, 0, 0, 0, 0, 0, 0];
let bootSectionRow = -1;

/** Catmull-Rom through the authored sections. A boot asks for one section some
 * forty times in a row, so the last one is kept. */
function bootSection(at: number): BootSection {
  if (at === bootSectionRow) return bootSectionAt;
  const last = BOOT_LAST.length - 1;
  const from = Math.floor(at);
  const t = at - from;
  const before = BOOT_LAST[Math.max(0, from - 1)]!,
    start = BOOT_LAST[from]!,
    end = BOOT_LAST[Math.min(last, from + 1)]!,
    after = BOOT_LAST[Math.min(last, from + 2)]!;
  for (let i = 0; i < 8; i++) {
    const a = before[i]!,
      b = start[i]!,
      c = end[i]!,
      d = after[i]!;
    bootSectionAt[i] =
      b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  bootSectionRow = at;
  return bootSectionAt;
}

/** One point of the upper: `row` counts sections from the toe, `bearing` turns
 * from the lacing (0) over the outer side (positive) to the sole or heel (PI).
 * `lift` stands it off the leather, in boot heights. */
export function bootPoint(
  length: number,
  height: number,
  row: number,
  bearing: number,
  side: number,
  lift = 0,
) {
  const at = Math.max(0, Math.min(BOOT_LAST.length - 1 - 1e-6, row));
  const [topZ, topY, endZ, endY, outer, inner, crown, base] = bootSection(at);
  const along = Math.cos(bearing);
  const across = Math.sin(bearing);
  const share = along > 0 ? 0.42 + 0.58 * along ** crown : 0.42 * (1 - (-along) ** base);
  // The collar dips under the ankle bones and rises at the tongue and the heel.
  const collar = smooth(at, 10.5, 12) * (0.05 * along * along - 0.12 * across * across);
  const grow = 1 + lift / Math.max(0.3, outer);
  return new THREE.Vector3(
    side * height * (across * (across > 0 ? outer : inner) * grow - 0.03 * smooth(topZ, 0.3, 0.6)),
    height * (endY + (topY - endY) * share + collar + lift * along * smooth(12 - at, 0, 6)),
    length * (endZ + (topZ - endZ) * share) - (at > 7 && along < 0 ? lift * height * -along : 0),
  );
}

/** Height on the handed upper over a point of the sole. */
export function footballBootUpperY(
  length: number,
  height: number,
  x: number,
  z: number,
  side: number,
) {
  let row = 5,
    bearing = 0,
    y = 0;
  for (let pass = 0; pass < 60; pass++) {
    const point = bootPoint(length, height, row, bearing, side);
    row = Math.max(0, Math.min(8, row + ((point.z - z) / length) * 6));
    bearing += ((x - point.x) * side) / height;
    y = point.y;
  }
  return y;
}

/** A surface from rows of points: position, uv and, if it has one, shade. */
function sheet(
  rows: number,
  columns: number,
  at: (row: number, column: number) => readonly [THREE.Vector3, number, number, number],
  mirrored = false,
) {
  const positions: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  for (let row = 0; row <= rows; row++)
    for (let column = 0; column <= columns; column++) {
      const [point, u, v, shade] = at(row, column);
      positions.push(point.x, point.y, point.z);
      uv.push(u, v);
      colors.push(shade, shade, shade);
      if (!row || column === columns) continue;
      const b = row * (columns + 1) + column;
      const a = b - columns - 1;
      if (mirrored) indices.push(a, b, a + 1, a + 1, b, b + 1);
      else indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

/** The upper, or the plate under it. The plate keeps the shared ground envelope
 * below; above it turns up round the leather and draws in under the arch. */
export function footballBoot(
  length: number,
  height: number,
  radial = 12,
  sole = false,
  subdivisions = radial >= 12 ? 6 : 4,
  side: -1 | 1 = 1,
  // The upper is cut in two colours along one of its sections: the heel, or the rest.
  heel?: boolean,
) {
  if (sole) {
    const plate = anatomicalSection(
      FOOTBALL_BOOT_PROFILE.map(({ z, width }) => ({
        y: z * length,
        width: width * height,
        depth: height * 0.045,
        centerDepth: height * 0.64,
      })),
      Math.min(radial, 32),
      1,
      true,
      3,
    );
    plate.rotateX(Math.PI / 2);
    const position = plate.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i) / height;
      const z = position.getZ(i) / length;
      const arch = bell(z, 0.01, 0.13);
      const up = THREE.MathUtils.clamp((y + 0.64) / 0.045, 0, 1);
      const back = smooth(-z, 0.02, 0.16);
      position.setX(i, x * (1 - arch * 0.17) * (1 - back * (0.18 + up * 0.06)));
      position.setZ(i, length * Math.min(z, 0.602));
      position.setY(i, height * (y + arch * 0.12 + Math.min(up, 0.5) * 0.17));
    }
    refreshSurfaceNormals(plate);
    return plate;
  }
  // The distant boot has as few rows as it always had.
  const rows = subdivisions * 8;
  const geometry = sheet(
    rows,
    radial,
    (row, column) => {
      const at = row === rows ? 13 : (row / (rows - 1)) * 12;
      const turn = (column / radial) * 2 - 1;
      const point = bootPoint(length, height, at, turn * Math.PI, side);
      // Unrolled from the lacing down each side: wrapped round, the grain of
      // the leather was drawn together into a pucker at the toe.
      const run = Math.abs(point.x) + bootPoint(length, height, at, 0, side).y - point.y;
      return [
        point,
        0.5 + (Math.sign(turn) * run) / (height * 3.4),
        0.33 + point.z / length,
        // Shade where the leather meets the plate, and inside the collar.
        (0.62 + 0.38 * smooth(point.y / height, -0.62, -0.38)) * (at > 12.4 ? 0.4 : 1),
      ];
    },
    side < 0,
  );
  geometry.userData["surfaceSeams"] = Array.from({ length: rows + 1 }, (_, row) => [
    row * (radial + 1),
    row * (radial + 1) + radial,
  ]);
  refreshSurfaceNormals(geometry);
  if (heel !== undefined) {
    const from = Math.round((rows - 1) * 0.635) * radial * 6,
      to = (rows - 1) * radial * 6;
    const index = Array.from(geometry.getIndex()!.array);
    const panel = index.splice(from, to - from);
    geometry.setIndex(heel ? panel : index);
  }
  return geometry;
}

/** A strip laid on the upper: a lace, a seam, a facing or a panel of the second
 * colour. `path` gives the section, the bearing and the half width along it. */
export function bootStrip(
  length: number,
  height: number,
  side: -1 | 1,
  steps: number,
  lift: number,
  path: (v: number) => readonly [number, number, number],
  tone = 1,
) {
  const geometry = sheet(
    steps,
    4,
    (step, column) => {
      const v = step / steps;
      const edge = [-1, -0.8, 0, 0.8, 1][column]!;
      const [row, bearing, half] = path(v);
      const [nextRow, nextBearing] = path(v + 0.01);
      // Square to its own run: a section is a third of the boot's height from
      // the next, and a radian about three fifths of it.
      const along = (nextRow - row) / 3,
        round = (nextBearing - bearing) * 0.6;
      const wide = (edge * half) / Math.hypot(along, round);
      return [
        bootPoint(
          length,
          height,
          row - wide * round * 3,
          bearing + (wide * along) / 0.6,
          side,
          // Cord is tucked into the leather; a printed panel lies on it whole.
          column % 4 ? lift * (1.35 - 0.35 * edge * edge) : lift < 0.02 ? lift * 0.6 : 0,
        ),
        column / 4,
        v,
        tone,
      ];
    },
    side < 0,
  );
  geometry.computeVertexNormals();
  return geometry;
}

/** A padded tongue lies between the lacing rails, down to the toe panel. */
export const footballBootTongue = (length: number, height: number, side: -1 | 1) =>
  bootStrip(length, height, side, 3, 0.03, (v) => [4.9 + v * 3.1, 0, 0.15 + v * 0.07]);

/** Mirrored moulded studs. Axial offsets follow a boot last, not a rectangular
 * grid. Their bases intersect the sole and tips fit inside its turf clearance. */
export function footballBootStuds(length: number, height: number, side: -1 | 1) {
  const lowerPlate = -height * 0.685;
  const depth = Math.min(0.006, height * 0.07);
  const inset = height * 0.15;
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
 * towards the other leg), its spread, and how far it winds round the limb from
 * end to end. Height is a fraction of the limb radius, bearings are radians.
 */
type Muscle = readonly [number, number, number, number, number, number?];
const BACK = Math.PI;
const MUSCLES: Record<LimbProfile, readonly Muscle[]> = {
  thigh: [
    // Rectus, the long sweep outside it, and the teardrop over the knee.
    [0.2, 0.42, 0.27, -0.06, 0.55, 0.3],
    [0.19, 0.55, 0.25, -1.15, 0.55, 0.5],
    [0.1, 0.77, 0.09, -0.82, 0.34],
    [0.25, 0.81, 0.085, 0.86, 0.4, -1.2],
    [-0.1, 0.66, 0.17, -0.52, 0.13, 0.6],
    [-0.11, 0.68, 0.16, 0.4, 0.15, 0.7],
    [-0.1, 0.87, 0.05, 0, 0.34],
    // Adductors, then the two hamstrings that end as cords beside the hollow.
    [0.08, 0.3, 0.22, 1.5, 0.6],
    [-0.09, 0.6, 0.26, -1.72, 0.17],
    [-0.09, 0.62, 0.24, 1.62, 0.2],
    [0.17, 0.5, 0.25, BACK - 0.5, 0.44],
    [0.18, 0.5, 0.25, BACK + 0.52, 0.42],
    [-0.08, 0.6, 0.25, BACK, 0.16],
    [0.1, 0.9, 0.08, BACK - 0.78, 0.2],
    [0.11, 0.9, 0.08, BACK + 0.8, 0.2],
  ],
  calf: [
    // The inner head hangs lower and fuller than the outer one.
    [0.3, 0.33, 0.13, BACK - 0.8, 0.66],
    [0.25, 0.27, 0.12, BACK + 0.88, 0.62],
    [0.17, 0.3, 0.13, BACK, 0.7],
    [-0.1, 0.36, 0.13, BACK, 0.17],
    [-0.07, 0.49, 0.045, BACK - 0.5, 0.5],
    [0.09, 0.52, 0.13, BACK - 1.15, 0.36],
    [0.09, 0.5, 0.13, BACK + 1.15, 0.36],
    [-0.08, 0.72, 0.17, BACK - 0.62, 0.26],
    [-0.08, 0.72, 0.17, BACK + 0.62, 0.26],
    // The shin is an edge between a flat of bone and the muscle beside it.
    [0.1, 0.27, 0.17, -0.55, 0.34, 0.4],
    [0.03, 0.45, 0.3, 0.1, 0.32],
    [-0.06, 0.4, 0.25, 0.7, 0.34],
    [0.07, 0.955, 0.03, 1.5, 0.4],
    [0.07, 0.96, 0.03, -1.6, 0.4],
  ],
  upperArm: [
    [0.2, 0.56, 0.17, 0.04, 0.52],
    [0.07, 0.72, 0.13, -1.05, 0.4],
    [0.17, 0.36, 0.2, BACK + 0.55, 0.5],
    [0.15, 0.42, 0.2, BACK - 0.5, 0.5],
    [-0.08, 0.6, 0.2, 1.28, 0.2, 0.3],
    [-0.09, 0.56, 0.18, -1.36, 0.19, -0.5],
    [-0.07, 0.7, 0.12, BACK, 0.34],
    [0.05, 0.2, 0.18, -1.57, 0.7],
  ],
  forearm: [
    [0.16, 0.19, 0.15, -1.05, 0.52, 1],
    [0.12, 0.24, 0.16, 1, 0.52, -0.4],
    [0.09, 0.27, 0.16, BACK + 0.85, 0.42, 0.8],
    [-0.08, 0.2, 0.17, -0.1, 0.24, 0.5],
    [-0.07, 0.36, 0.22, BACK - 0.35, 0.18],
    [-0.05, 0.36, 0.2, BACK + 0.3, 0.16],
    [0.05, 0.05, 0.05, BACK, 0.4],
    // Tendons of the wrist, and the head of the ulna.
    [0.035, 0.84, 0.11, 0.1, 0.11],
    [0.03, 0.84, 0.11, -0.4, 0.11],
    [0.055, 0.93, 0.035, BACK - 0.75, 0.34],
  ],
};
/** The knee belongs to both segments: position counts from the joint itself, so
 * the last ring of the thigh and the first of the shin stay the same ring. */
const KNEE: readonly Muscle[] = [
  // Kneecap and its two dimples, the tendon below it and the hollow behind.
  [0.17, 0, 0.055, 0, 0.42],
  [-0.1, 0, 0.055, 0.85, 0.27],
  [-0.1, 0, 0.055, -0.85, 0.27],
  [0.085, 0.13, 0.04, 0, 0.24],
  [0.04, 0, 0.07, 1.5, 0.45],
  [0.04, 0, 0.07, -1.5, 0.45],
  [-0.1, 0, 0.09, BACK, 0.42],
];

/** How far the muscles lift the surface, and how deep the furrows are there. */
function muscleRelief(muscles: readonly Muscle[], u: number, bearing: number) {
  let relief = 0,
    furrow = 0;
  // By index: this runs for every vertex of four limbs, and unpacking each row
  // through its iterator was a tenth of the time it takes to build an athlete.
  for (let i = 0; i < muscles.length; i++) {
    const muscle = muscles[i]!;
    const off = u - muscle[1];
    if (Math.abs(off) > muscle[2] * 2.4) continue;
    const turn = Math.abs(bearing - muscle[3] - (muscle[5] ?? 0) * off) % (Math.PI * 2);
    const apart = Math.min(turn, Math.PI * 2 - turn);
    const part = muscle[0] * Math.exp(-((off / muscle[2]) ** 2) - (apart / muscle[4]) ** 2);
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
      [0, 1.03, 0.96],
      [0.24, 1.02, 0.97],
      [0.55, 0.89, 0.95],
      [0.84, 0.76, 0.77],
      [1, ...ELBOW],
    ],
    forearm: [
      [0, ...ELBOW],
      [0.2, 0.86, 0.83],
      [0.46, 0.77, 0.73],
      [0.8, 0.56, 0.47],
      [1, 0.55, 0.43],
    ],
    thigh: [
      [0, 1.18, 1.12],
      [0.27, 1.21, 1.21],
      [0.46, 1.16, 1.21],
      [0.85, 0.79, 0.86],
      [1, 0.7, 0.79],
    ],
    calf: [
      [0, 0.7, 0.79],
      [0.3, 0.78, 0.84],
      [0.46, 0.7, 0.75],
      [0.75, 0.46, 0.55],
      [1, 0.41, 0.52],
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
    const ends = smooth(u, 0, 0.12) * (1 - smooth(u, 0.93, 1));
    const swell = 1 + ((muscle * ends + knee) * radius) / around;
    // The Achilles tendon turns back into the heel. A leg that came straight
    // down into the boot left the counter behind it like a slipper.
    const tendon =
      kind === "calf" && front < 0 ? (radius * 0.36 * z * smooth(u, 0.84, 1.03)) / around : 0;
    position.setXYZ(i, x * swell, position.getY(i), z * swell + tendon);
    // A furrow holds shade that no lamp of the stadium reaches.
    const shade = 1 + (dip * ends + hollow) * 2;
    for (let c = 0; c < 3; c++) complexion[i * 3 + c]! *= shade;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(complexion, 3));
  refreshSurfaceNormals(geometry);
  smoothRingSeams(geometry, radial);
  if (!rigidEnds) ringNormals(geometry, radial, [0, position.count / (radial + 1) - 1]);
  return geometry;
}

/** Both segments of a joint end on one ring. Its normals come from the ring
 * alone: taken from the faces on either side, they drew a line across it. */
function ringNormals(geometry: THREE.BufferGeometry, radial: number, rows: readonly number[]) {
  const position = geometry.getAttribute("position");
  for (const row of rows)
    for (let step = 0; step <= radial; step++) {
      const from = row * (radial + 1);
      const next = from + ((step + 1) % radial),
        last = from + ((step + radial - 1) % radial);
      const x = position.getZ(last) - position.getZ(next),
        z = position.getX(next) - position.getX(last);
      const size = Math.hypot(x, z);
      geometry.getAttribute("normal").setXYZ(from + step, x / size, 0, z / size);
    }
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
  const pigment = limb.getAttribute("color");
  const colors: number[] = [];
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
      for (let c = 0; c < 3; c++)
        colors.push(
          THREE.MathUtils.lerp(pigment.getComponent(a, c), pigment.getComponent(b, c), t),
        );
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
  cover.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  cover.setIndex(indices);
  cover.userData["surfaceSeams"] = heights.map((_, row) => [
    row * (radial + 1),
    row * (radial + 1) + radial,
  ]);
  refreshSurfaceNormals(cover);
  // Bare skin, not a garment: it ends on the ring of the next segment.
  if (!offset) ringNormals(cover, radial, [0]);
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
    const u = -position.getY(i) / length;
    // Past the knee it only lines the shin, for the frame in which one bends.
    const inset = u > 1.01 ? 0.9 : 0.72 + 0.28 * smooth(u, 0, 0.4);
    position.setX(i, position.getX(i) * inset);
    position.setZ(i, position.getZ(i) * inset);
  }
  refreshSurfaceNormals(geometry);
  ringNormals(geometry, radial, [1]);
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
