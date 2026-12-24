import * as THREE from "three";
import { matchLighting } from "@/game/match-lighting";
import type { TimeOfDay, Weather } from "@/game/matchday";
import type { Proportions } from "@/game/player-model";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { STAND_SHADE_GLSL, standShadeUniforms } from "@/game/stand-shade";
import { FLOODLIGHTS } from "../stadium/floodlight-layout";

/** What the shadow needs to know about the match around the athletes. */
export type PitchLight = Readonly<{ time: TimeOfDay; weather: Weather }>;

type Joint = THREE.Matrix4;

/** Draw order of whoever stands on the pitch: after the shadows, or the sheet
 * would cut a dark line across every boot at the height of the leaves. */
export const OVER_SHADOWS = 2;

/** Twenty-two athletes and three officials of thirteen capsules, and the ball. */
const CAPSULES = 326;

/**
 * Each instance is one capsule and each layer one lamp; the last layer is the
 * sky straight above, for the contact under the boots. The quad is laid out in
 * the plane facing the lamp, where the shadow of a capsule is a plain capsule,
 * and then followed down to the grass.
 */
const MASK_VERTEX = /* glsl */ `
uniform vec4 lamps[4];
varying vec2 vPoint; varying vec4 vAxis; varying vec4 vEdge; varying vec4 vInk; varying vec2 vFade;
void main() {
  vec4 a = instanceMatrix[0], b = instanceMatrix[1];
  int layer = gl_VertexID / 6, id = gl_VertexID % 6;
  if (id > 2) id = 6 - id;
  vec2 corner = vec2(id & 1, id >> 1) * 2.0 - 1.0;
  vec3 middle = (a.xyz + b.xyz) * 0.5;
  vec2 height = max(vec2(a.y, b.y), 0.0);
  vec3 ray = vec3(0.0, 1.0, 0.0);
  // Occlusion is full under the body and fades outwards from its rim.
  vec2 soft = 0.06 + height * 0.5;
  vec2 radius = vec2(a.w, b.w) + soft;
  vFade = 1.0 / (1.0 + height * height * 42.0);
  vInk = LAMPS > 1 ? vec4(0.125) : vec4(0.0, 1.0, 1.0, 1.0);
  if (layer < LAMPS) {
    vec3 reach = lamps[layer].xyz - middle * lamps[layer].w;
    ray = normalize(reach);
    // Lambert and inverse square: a far rack throws a longer, fainter shadow.
    float total = 0.0;
    for (int i = 0; i < LAMPS; i++) {
      vec3 lamp = lamps[i].xyz - middle * lamps[i].w;
      total += pow(dot(lamp, lamp), -1.5);
    }
    vInk = vec4(equal(ivec4(layer), ivec4(0, 1, 2, 3))) * pow(dot(reach, reach), -1.5) / total;
    if (LAMPS > 1) vInk *= 0.72;
    soft = 0.01 + height / ray.y * BLUR;
    radius = vec2(a.w, b.w);
    vFade = vec2(1.0);
  }
  vec3 across = normalize(vec3(ray.z + 0.0001, 0.0, -ray.x));
  vec3 up = cross(ray, across);
  vec3 along = vec3(across.z, 0.0, -across.x);
  vAxis = vec4(vec2(dot(a.xyz, across), dot(a.xyz, up)), vec2(dot(b.xyz, across), dot(b.xyz, up)));
  vEdge = vec4(radius, soft);
  vec2 axis = vAxis.zw - vAxis.xy;
  axis = dot(axis, axis) > 0.000001 ? normalize(axis) : vec2(1.0, 0.0);
  // A low lens stretches one pixel over decimetres of grass: leave it room.
  vec3 lens = cameraPosition - middle;
  float rim = max(radius.x + soft.x, radius.y + soft.y)
    + dot(lens, lens) / max(cameraPosition.y, 0.5) * 0.004 / projectionMatrix[1][1];
  vPoint = (corner.y < 0.0 ? vAxis.xy : vAxis.zw)
    + (axis * corner.y + vec2(-axis.y, axis.x) * corner.x) * rim;
  gl_Position = max(vFade.x, vFade.y) < 0.03 ? vec4(2.0) : projectionMatrix * viewMatrix
    * vec4(across * vPoint.x + along * vPoint.y / dot(along, up), 1.0);
}`;

/** Crisp at the boot and diffuse at the head: the blur follows the height. */
const MASK_FRAGMENT = /* glsl */ `
varying vec2 vPoint; varying vec4 vAxis; varying vec4 vEdge; varying vec4 vInk; varying vec2 vFade;
void main() {
  vec2 axis = vAxis.zw - vAxis.xy, reach = vPoint - vAxis.xy;
  float t = clamp(dot(reach, axis) / max(dot(axis, axis), 0.000001), 0.0, 1.0);
  float edge = length(reach - axis * t) - mix(vEdge.x, vEdge.y, t);
  float soft = max(mix(vEdge.z, vEdge.w, t), fwidth(edge));
  gl_FragColor = vInk * mix(vFade.x, vFade.y, t) * (1.0 - smoothstep(-soft, soft, edge));
}`;

const SHEET_VERTEX = /* glsl */ `
varying vec2 vGround;
void main() {
  vGround = vec2(position.x, -position.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

/** Multiplies the pitch by the light that is left. By day an athlete leaves the
 * same tint as the stands and takes nothing away where they already cover it, so
 * the two shades meet without a seam. Contact darkens the leaves under a boot. */
const sheetFragment = (resolution: number) => /* glsl */ `
varying vec2 vGround; uniform sampler2D shadowMask;
${STAND_SHADE_GLSL}
void main() {
  vec4 mask = texture2D(shadowMask, gl_FragCoord.xy * ${resolution} / vec2(textureSize(shadowMask, 0)));
  vec3 left = vec3(1.0 - min(0.92, dot(mask, vec4(1.0))));
  #if LAMPS < 2
    float roof = 1.0 - standLight(vec3(vGround.x, 0.0, vGround.y));
    left = mix(vec3(1.0), standTint, max(roof, mask.r * standSun.z)) / mix(vec3(1.0), standTint, roof)
      * (1.0 - mask.g * 0.6);
  #endif
  gl_FragColor = vec4(left, 1.0);
  #include <colorspace_fragment>
}`;

/**
 * Silhouettes of everyone on the pitch, for every lamp that lights it.
 *
 * Capsules along the body segments are drawn once into a small screen-space
 * target that keeps the darkest value, so limbs and crossing athletes saturate
 * instead of adding up. One sheet over the grass then applies the target. Two
 * draws in total, and they replace the round blobs of the athletes and the ball.
 */
export class PitchShadows extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  /** Capsules written this frame. Rigs and the ball add theirs before the draw. */
  used = 0;
  /** Where a shadow lies from the boots: athletes just out of frame still cast. */
  readonly bounds: THREE.Sphere;
  private readonly target: THREE.WebGLRenderTarget;
  /** Each matrix holds two ends of a capsule: position and radius. */
  private readonly mask: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(
    { time, weather }: PitchLight,
    private readonly resolution: number,
  ) {
    const night = time === "noite";
    const cloud = weather === "chuva" || weather === "neve";
    const [x, y, z] = matchLighting(time, weather, false).keyPosition;
    const reach = Math.hypot(x, z) / y;
    const LAMPS = night ? 4 : 1;
    const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    super(
      new THREE.PlaneGeometry(FIELD_X * 2 + 18, FIELD_Z * 2 + 16),
      // Not marked transparent: it goes with the solid ground, before the boots
      // and the ball that stand in it.
      new THREE.ShaderMaterial({
        defines: { LAMPS },
        uniforms: { ...standShadeUniforms, shadowMask: { value: target.texture } },
        vertexShader: SHEET_VERTEX,
        fragmentShader: sheetFragment(resolution),
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.ZeroFactor,
        blendDst: THREE.SrcColorFactor,
      }),
    );
    this.target = target;
    this.rotation.x = -Math.PI / 2;
    // Above the leaf tips, which reach 4.5 cm. The mask is read by screen position,
    // so the height of the sheet decides what it covers and never moves a shadow.
    this.position.y = 0.05;
    this.renderOrder = OVER_SHADOWS - 0.5;
    this.bounds = new THREE.Sphere(
      night ? undefined : new THREE.Vector3((-0.9 * x) / y, 0, (-0.9 * z) / y),
      night ? 7 : 1 + 0.9 * reach,
    );
    this.mask = new THREE.InstancedMesh(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        defines: { LAMPS, BLUR: night ? 0.03 : cloud ? 0.09 : 0.012 },
        vertexShader: MASK_VERTEX,
        fragmentShader: MASK_FRAGMENT,
        uniforms: {
          lamps: {
            value: FLOODLIGHTS.map(({ aperture }) =>
              night ? new THREE.Vector4(...aperture, 1) : new THREE.Vector4(x, y, z, 0),
            ),
          },
        },
        side: THREE.DoubleSide,
        depthTest: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendDst: THREE.OneFactor,
      }),
      CAPSULES,
    );
    this.mask.geometry.setDrawRange(0, 6 * LAMPS + 6);
    this.mask.frustumCulled = false;
  }

  /** From a point down one joint's own axis to a point down another's. */
  capsule(
    from: Joint,
    y0: number,
    r0: number,
    to: Joint,
    y1: number,
    r1: number,
    x0 = 0,
    x1 = 0,
    z0 = 0,
    z1 = 0,
  ): void {
    if (this.used >= CAPSULES) return;
    const out = this.mask.instanceMatrix.array;
    const at = this.used++ * 16;
    const a = from.elements;
    const b = to.elements;
    for (let i = 0; i < 3; i++) {
      out[at + i] = a[i]! * x0 + a[i + 4]! * y0 + a[i + 8]! * z0 + a[i + 12]!;
      out[at + i + 4] = b[i]! * x1 + b[i + 4]! * y1 + b[i + 8]! * z1 + b[i + 12]!;
    }
    out[at + 3] = r0;
    out[at + 7] = r1;
  }

  /** Two columns from pelvis to shoulders turn with the trunk; then the head. */
  trunk(hips: Joint, chest: Joint, neck: Joint, p: Proportions): void {
    for (let x = -1; x < 2; x += 2)
      this.capsule(
        hips,
        p.hipH * -0.3,
        p.chestD,
        chest,
        p.chestLen * 0.62,
        p.chestD,
        x * p.hipW * 0.24,
        x * p.chestW * 0.56,
      );
    this.capsule(neck, 0, p.neckR, neck, p.neckLen + p.headR * 0.9, p.headR);
  }

  limbs(arm: Joint, fore: Joint, thigh: Joint, shin: Joint, ankle: Joint, p: Proportions): void {
    const { armR, legR, footH, footLen } = p;
    this.capsule(arm, 0, armR * 1.3, fore, 0, armR);
    this.capsule(fore, 0, armR, fore, -p.foreArm - p.handR * 1.6, armR * 0.6);
    this.capsule(thigh, 0, legR * 1.5, shin, 0, legR);
    this.capsule(shin, 0, legR, ankle, 0, legR * 0.6);
    this.capsule(
      ankle,
      footH * -0.4,
      footH * 0.4,
      ankle,
      footH * -0.5,
      footH * 0.35,
      0,
      0,
      footLen * -0.16,
      footLen * 0.5,
    );
  }

  override onBeforeRender = (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ): void => {
    const { mask, target, resolution, used } = this;
    for (const cast of castersOf(scene)) cast(this);
    mask.count = this.used;
    mask.instanceMatrix.needsUpdate = true;
    // A second view of the same frame appends the same casters again.
    this.used = used;
    const output = renderer.getRenderTarget();
    const { width, height } = output ?? renderer.domElement;
    target.setSize(Math.ceil(width * resolution), Math.ceil(height * resolution));
    const alpha = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(mask, camera);
    renderer.setRenderTarget(output);
    renderer.setClearAlpha(alpha);
  };

  override dispose(): void {
    const { mask } = this;
    for (const owned of [
      this.geometry,
      this.material,
      this.target,
      mask.geometry,
      mask.material,
      mask,
    ])
      owned.dispose();
  }
}

/** Reads finished joints right before the draw, when every rig has posed. */
type ShadowCaster = (shadows: PitchShadows) => void;

function castersOf(scene: THREE.Object3D): Set<ShadowCaster> {
  return (scene.userData["pitchCasters"] ??= new Set<ShadowCaster>()) as Set<ShadowCaster>;
}

export function castOnPitch(scene: THREE.Object3D, caster: ShadowCaster): () => void {
  const casters = castersOf(scene).add(caster);
  return () => void casters.delete(caster);
}

/** The same capsules for a skinned skeleton, from its posed bones. */
export function castRigOnPitch(
  scene: THREE.Object3D,
  bones: Readonly<Record<string, THREE.Object3D>>,
  p: Proportions,
  standing?: () => boolean,
): () => void {
  const joints = (...names: string[]) => names.map((name) => bones[name]!.matrixWorld);
  const trunk = joints("hips", "chest", "neck") as [Joint, Joint, Joint];
  const limbs = ["L", "R"].map((side) =>
    joints(...["arm", "fore", "leg", "knee", "ankle"].map((name) => name + side)),
  ) as [Joint, Joint, Joint, Joint, Joint][];
  return castOnPitch(scene, (shadows) => {
    if (standing?.() === false) return;
    shadows.trunk(...trunk, p);
    for (const limb of limbs) shadows.limbs(...limb, p);
  });
}
