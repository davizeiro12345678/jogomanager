import * as THREE from "three";
import { BODY_CAPSULES, type bodyJoints, castBody, writeCapsule } from "./athlete-capsules";
import type { Proportions } from "./player-model";

const TEXELS = BODY_CAPSULES * 2;

/**
 * A skeleton that also carries the capsules of its body, in the last texels of
 * the bone texture three already uploads for it. Every surface can then see what
 * the rest of the body hides from it, without a texture, a uniform or a draw.
 */
export class AthleteSkeleton extends THREE.Skeleton {
  constructor(
    bones: THREE.Bone[],
    inverses: THREE.Matrix4[],
    private readonly joints: ReturnType<typeof bodyJoints>,
    private readonly p: Proportions,
  ) {
    super(bones, inverses);
    this.computeBoneTexture();
  }

  /** three's own layout, with as many rows more as the capsules need: the whole
   * texture goes to the graphics card every frame. three also calls this to draw a
   * skeleton that was disposed, whose matrices already have the larger size. */
  override computeBoneTexture(): this {
    const width = Math.ceil(Math.sqrt(this.bones.length * 4) / 4) * 4;
    const height = Math.ceil((this.bones.length * 4 + TEXELS) / width);
    const texels = new Float32Array(width * height * 4);
    texels.set(this.boneMatrices!);
    this.boneMatrices = texels;
    this.boneTexture = new THREE.DataTexture(
      texels,
      width,
      height,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    this.boneTexture.needsUpdate = true;
    return this;
  }

  /** three calls this once a frame, when every joint is where it will be drawn. */
  override update(): void {
    super.update();
    const texels = this.boneMatrices!;
    let at = texels.length - TEXELS * 4;
    castBody(
      {
        capsule: (...segment) => {
          writeCapsule(texels, at, segment);
          at += 8;
        },
      },
      this.joints,
      this.p,
    );
  }
}

/**
 * What the other parts of the body leave to a point of the surface: x of the sky
 * and y of the key light. A part never shades itself, because its own capsule
 * lies right under it: its surface faces away from the axis, and the ray to the
 * lamp only counts parts further off.
 */
export const BODY_LIGHT_GLSL = /* glsl */ `
uniform highp sampler2D boneTexture;
vec2 bodyLight(vec3 p, vec3 n, vec3 l) {
  ivec2 size = textureSize(boneTexture, 0);
  int first = size.x * size.y - ${TEXELS};
  vec2 left = vec2(1.0);
  for (int i = first; i < first + ${TEXELS}; i += 2) {
    vec4 a = texelFetch(boneTexture, ivec2(i % size.x, i / size.x), 0);
    vec4 b = texelFetch(boneTexture, ivec2((i + 1) % size.x, (i + 1) / size.x), 0);
    vec3 axis = b.xyz - a.xyz, from = p - a.xyz;
    float reach = max(dot(axis, axis), 0.000001), along = dot(from, axis);
    float t = clamp(along / reach, 0.0, 1.0);
    vec3 away = from - axis * t;
    float gap = max(length(away), 0.0001), near = max(a.w, b.w) / gap;
    left.x *= 1.0 - clamp(-dot(away, n) / gap, 0.0, 1.0) * min(near * near, 1.0);
    #ifdef BARE_SKIN
      // The short sleeve ends at 48% of the arm and the shorts at 58% of the
      // thigh, and both throw a soft shade on the skin that comes out of them.
      int part = (i - first) / 2;
      float cuff = part % 5 == 3 ? 0.478 : part == 5 || part == 10 ? 0.58 : -1.0;
      left *= 1.0 - 0.55 * smoothstep(0.6, 0.8, near) * (1.0 - smoothstep(-0.02, 0.13, t - cuff));
    #endif
    // Closest approach between the ray to the lamp and the axis of the part.
    float lean = dot(axis, l), ahead = dot(from, l);
    float s = clamp((along - ahead * lean) / max(reach - lean * lean, 0.000001), 0.0, 1.0);
    float ray = max(s * lean - ahead, 0.0);
    float miss = length(from + l * ray - axis * s) - mix(a.w, b.w, s);
    float soft = 0.012 + ray * 0.09;
    left.y *= 1.0 - (1.0 - smoothstep(-soft, soft, miss)) * (1.0 - smoothstep(0.59, 0.8, near));
  }
  return left;
}`;

/** Fills `body` at the world position `shadeAt`, once the normal is final. */
export const BODY_LIGHT_CALL = /* glsl */ `
    #if NUM_DIR_LIGHTS > 0
      body = bodyLight(shadeAt, normal * mat3(viewMatrix), directionalLights[0].direction * mat3(viewMatrix));
    #endif`;
