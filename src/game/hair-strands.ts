import * as THREE from "three";
import { hairScatter, SURFACE_NOISE } from "./body-surface";
import type { HairStyle } from "./player-model";

const { smoothstep, clamp, lerp } = THREE.MathUtils;

/** How a surface of the hair material is drawn, told by its U: 0 to 1 is the
 * shell on the scalp, 2 and up one ribbon of strands per unit, 50 and up a tuft
 * of whiskers, 90 and up a plait, 100 and up a dread. Below zero grow the whiskers of a beard: from -2
 * on the jaw, from -4 on the lip, and with V from 2 on where they are shaved. */
export const TUFT_U = 50,
  PLAIT_U = 90,
  DREAD_U = 100;
const FIBRES = 9;
const fract = (x: number) => x - Math.floor(x);
const hash = (a: number, b: number) => fract(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453);

/** Cover of a ribbon at one point: strands of their own length that leave the
 * skin one by one, lie together as a lock and part towards their tips. The
 * shader below does the same sum. */
export function strandAlpha(u: number, v: number): number {
  if (u >= PLAIT_U) return 1;
  const lock = Math.floor(u),
    x = u - lock,
    // Whiskers stand apart from the root on.
    tuft = lock < TUFT_U ? 0 : 1,
    fibre = x * (FIBRES - 4 * tuft);
  const ridge = 1 - Math.abs(2 * fract(fibre) - 1),
    edge = Math.min(1, 2 - 2 * Math.abs(2 * x - 1)),
    own = hash(Math.floor(fibre), lock);
  const thin = lerp(
    lerp(-0.4, 0.3, tuft),
    1.1,
    smoothstep(v / ((0.66 + 0.34 * own) * (0.62 + 0.38 * edge)), 0.3, 1),
  );
  const root = v + 0.05 * ridge - 0.08 * own - tuft * (0.36 * own + 0.3 * (1 - edge) - 0.06);
  return smoothstep(ridge, thin, thin + 0.35) * smoothstep(root, -0.02, 0.06);
}

/**
 * Hair is thousands of fibres, not a lacquered cap. Each lock has a tone, a dark
 * root and lighter ends; the sun of the match draws one pale highlight across the
 * strands, broken at a different height on every one, and a wider one in the
 * colour of the hair under it (Kajiya-Kay). In the shade both are gone.
 */
export function applyHairStrands(material: THREE.Material) {
  material.onBeforeCompile = (shader) => {
    const add = (stage: "vertexShader" | "fragmentShader", chunk: string, code: string) => {
      const include = `#include <${chunk}>`;
      shader[stage] = shader[stage].replace(include, `${include}\n${code}`);
    };
    add("vertexShader", "common", "varying vec2 vHair;");
    add("vertexShader", "begin_vertex", "vHair=uv;");
    add(
      "fragmentShader",
      "common",
      `#define ease smoothstep
varying vec2 vHair;${SURFACE_NOISE}
float rnd(float a,float b){return fract(sin(a*12.9898+b*78.233)*43758.5453);}`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <lights_physical_pars_fragment>", hairScatter())
      // The samples of a pixel take the cover as it is: a hair is never cut out.
      .replace("#include <alphatest_fragment>", "if(diffuseColor.a<.15)discard;");
    // Strands thinner than a pixel melt into the tone of their lock (`fine`), no
    // two are as wide or run quite straight (`sway`). Whiskers thin out towards
    // every border of the beard (`dense`), and are gone where they would be finer
    // than a pixel: the samples have four steps of cover, and drew them as bands.
    // The shade of the beard itself is in the skin.
    add(
      "fragmentShader",
      "alphamap_fragment",
      `float ribbon=step(1.5,vHair.x),rope=step(${PLAIT_U - 1}.5,vHair.x),beard=step(vHair.x,-.5);
float lock=floor(vHair.x),across=vHair.x-lock,along=vHair.y;
float frizz=step(along,-.0001),tuft=step(${TUFT_U - 1}.5,lock);
float edge=min(1.,2.-2.*abs(2.*across-1.)),count=mix(110.,${FIBRES}.-4.*tuft,ribbon);
float fine=1.-ease(.35,1.,fwidth(vHair.x)*count);
float sway=(surfaceNoise(vec2(across*4.+lock*7.,along*2.6))-.5)*ribbon*.3;
float fibre=(across+sway*edge)*count;
float ridge=mix(.5,1.-abs(2.*fract(fibre)-1.),fine),own=mix(.5,rnd(floor(fibre),lock),fine);
float cover=1.,tone=mix(.55+.5*surfaceNoise(vec2(across*60.,along*3.)),.8,ease(.55,.9,along));
if(rope>.5){
float plait=step(vHair.x,${DREAD_U}.);
float turn=abs(fract(along*mix(5.,11.,plait)+mix(across,abs(2.*fract(across*2.)-1.)*.7,plait))*2.-1.);
tone=mix(.4,1.15,ease(0.,.55,turn))*(.7+.6*surfaceNoise(vec2(across*26.,along*34.)));
}else if(frizz>.5){
ridge=mix(.5,ease(.3,.7,surfaceNoise(vec2(across*240.,along*64.))),fine);
tone=.3+ridge;
}else if(ribbon>.5){
float thin=mix(mix(-.4,.3,tuft),1.1,ease(.3,1.,along/((.66+.34*own)*(.62+.38*edge))));
cover=ease(thin,thin+.35,ridge)*ease(-.02,.06,along+.05*ridge-.08*own-tuft*(.36*own+.3*(1.-edge)-.06));
tone=(.66+.6*rnd(lock,3.))*(.6+.5*ridge+.35*own)*mix(mix(.42,.8,tuft),1.12,ease(0.,.55,along));
}else if(beard>.5){
float lip=step(vHair.x,-2.5),shaved=step(1.5,along);
along-=2.*shaved;
float dense=ease(0.,.3,along)*ease(0.,.3+.5*shaved,1.-along)*ease(0.,.3,.5-abs(across-.5));
vec2 grow=vec2(across*mix(180.,52.,lip),along*mix(14.,5.,lip)*(1.+shaved));
ridge=surfaceNoise(grow);own=.5;tone=.8;
cover=(1.-ease(.5,1.1,length(fwidth(grow))))*ease(0.,.25,ridge-1.+dense*(.75-.25*shaved));
}
diffuseColor.a*=cover;`,
    );
    // Ribbons take the light of the head they lie on, from either face.
    add(
      "fragmentShader",
      "normal_fragment_begin",
      "normal=normalize(vNormal);\n#ifdef USE_NORMALMAP_TANGENTSPACE\ntbn[2]=normal;\n#endif",
    );
    // Fair hair is ash and sand, not yellow paint. The fibres (`grain`) run along
    // v, the surface direction in which u stands still, and a lock is round: it
    // turns away from the light at both of its sides.
    add(
      "fragmentShader",
      "normal_fragment_maps",
      `float fair=dot(diffuseColor.rgb,vec3(.3,.6,.1));
diffuseColor.rgb=mix(diffuseColor.rgb,fair*vec3(1.2,.96,.66),.55*ease(.03,.15,fair))*tone;
vec2 hairDx=dFdx(vHair),hairDy=dFdy(vHair);
vec3 grain=dFdx(vViewPosition)*hairDy.x-dFdy(vViewPosition)*hairDx.x;
grain=normalize(grain-normal*dot(grain,normal)+.000001);
normal=normalize(normal+cross(grain,normal)*(across-.5)*.9*ribbon*(1.-rope));`,
    );
    add(
      "fragmentShader",
      "lights_fragment_end",
      `#if NUM_DIR_LIGHTS > 0
vec3 sun=directionalLights[0].direction,halfway=normalize(sun+normalize(vViewPosition));
float shift=(ridge+own-1.)*.2;
float tip=dot(normalize(grain+normal*(shift-.08)),halfway),root=dot(normalize(grain+normal*(shift+.16)),halfway);
float lit=ease(-.15,.5,dot(normal,sun))*body.y*standLight(shadeAt)*mix(.35+.65*max(ribbon,frizz),.2,beard)*min(tone,1.)*(.3+.8*ridge);
reflectedLight.directSpecular+=directionalLights[0].color*lit
*((.035-.3*min(fair,.05))*pow(max(0.,1.-tip*tip),55.)+(.42-.3*fair)*diffuseColor.rgb*pow(max(0.,1.-root*root),10.));
#endif`,
    );
  };
  material.customProgramCacheKey = () => "hair-strands-v5";
}

/** Surfaces under construction, in head units. */
export type Growth = Record<"position" | "normal" | "uv" | "color" | "index", number[]>;
export const newGrowth = (): Growth => ({ position: [], normal: [], uv: [], color: [], index: [] });

const WIDE = 0.852,
  DEEP = 0.89,
  POWER = 2.2;
/** Half the height of the skull above and below its centre. */
const tall = (y: number) => (y > 0 ? 0.79 : 1.35);
const vector = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Centre of the skull that the hair is measured from. */
const SKULL = vector(0, 0.35, -0.044);
export const awayFromSkull = (p: THREE.Vector3, times: number) =>
  p.sub(SKULL).multiplyScalar(times).add(SKULL);

/** The skull above the ears as one round formula: how many times its own radius
 * a point is from the centre, and which way is out. */
function skullAt(p: THREE.Vector3, out: THREE.Vector3): number {
  out.subVectors(p, SKULL);
  const size = [WIDE, tall(out.y), DEEP];
  let sum = 0;
  out.fromArray(
    out.toArray().map((at, k) => {
      const a = Math.abs(at) / size[k]!;
      sum += a ** POWER;
      return (Math.sign(at) * a ** (POWER - 1)) / size[k]!;
    }),
  );
  out.normalize();
  return sum ** (1 / POWER);
}

/** Of each cut: thickness of the shell under the strands on the sides and on top,
 * in skull radii; length on top and on the sides, how far it stands up, half
 * breadth of a lock, how much it curls, how heavily it falls, how untidy it is. */
type Cut = [number, number, number, number, number, number, number, number, number];
const CUTS: Partial<Record<HairStyle, Cut>> = {
  short: [0.012, 0.06, 0.42, 0.14, 0.55, 0.036, 0, 0.2, 0.34],
  medium: [0.02, 0.1, 1, 0.6, 0.3, 0.04, 0, 1.1, 0.13],
  headband: [0.03, 0.08, 1, 0.4, 0.26, 0.038, 0, 0.3, 0.14],
  curly: [0.035, 0.17, 0.56, 0.26, 0.7, 0.026, 1.2, 0, 0],
  afro: [0, 0, 0.19, 0.19, 1, 0.018, 1.7, 0, 0],
  mohawk: [0.02, 0.11, 0.52, 0.3, 2.2, 0.045, 0, 0.1, 0.3],
  bun: [0.012, 0.016, 0.75, 0.75, 0.05, 0.05, 0, 0, 0.05],
  ponytail: [0.012, 0.016, 0.85, 0.85, 0.05, 0.05, 0, 0, 0.06],
  dreads: [0.03, 0.05, 1.75, 1.4, 0.22, 0.056, 0, 0, 0.12],
};
/** Where tied hair is gathered. */
export const KNOT: Partial<Record<HairStyle, THREE.Vector3>> = {
  bun: vector(0, 1.24, -0.4),
  ponytail: vector(0, 0.92, -0.78),
};
/** Pulled back from the face, by a knot or a band. */
export const tied = (style: HairStyle) => style === "headband" || !!KNOT[style];
/** A mohawk is one strip from the forehead to the nape. */
export const strip = (style: HairStyle, x: number) =>
  style === "mohawk" ? Math.exp(-((x / 0.23) ** 4)) : 1;

/** Thickness of the shell at a point. Without strands of its own (`bare`) it has
 * to fill the silhouette alone. */
export function shellLift(
  style: HairStyle,
  p: THREE.Vector3,
  depth: number,
  volume: number,
  bare = false,
): number {
  if (style === "afro") return (bare ? 0.42 : 0.33) * volume * clamp(depth / 0.5, 0, 1) ** 0.7;
  const [low, high] = CUTS[style] ?? [0.012, 0.016];
  const lift = low + high * smoothstep(p.y, 0.4, 0.95);
  return smoothstep(depth, 0, 0.24) * lift * volume * strip(style, p.x) * (bare ? 1.6 : 1);
}

export interface Groom {
  style: HairStyle;
  seed: number;
  parting: number;
  volume: number;
  /** Signed distance to the hairline, in head radii. */
  depthAt: (y: number, angle: number) => number;
  /** Triangles for the strands, and the sections along one of them. */
  triangles: number;
  sections: number;
}

const up = vector(),
  side = vector(),
  axis = vector(),
  spot = vector(),
  point = vector(),
  n = vector();

/** Points of a lock and the way each of them faces. */
type Path = [THREE.Vector3[], THREE.Vector3[]];
/** `at` moves `point` and `n` along the lock. */
function trace(steps: number, at: (t: number, i: number) => void): Path {
  const path: Path = [[], []];
  for (let i = 0; i <= steps; i++) {
    at(i / steps, i);
    path[0].push(point.clone());
    path[1].push(n.clone());
  }
  return path;
}

/** One lock along a path: a ribbon that ends in a point, or a round rope. */
export function addLock(
  to: Growth,
  [path, facing]: Path,
  girth: (t: number) => number,
  u: number,
  shade = 1,
  radial = 0,
  tip = 1,
  from = 0,
) {
  const last = path.length - 1;
  path.forEach((centre, i) => {
    const start = to.position.length / 3,
      t = i / last,
      face = facing[i]!,
      ends = i === last && !radial,
      count = ends ? 0 : radial || 1;
    axis.subVectors(path[Math.min(last, i + 1)]!, path[Math.max(0, i - 1)]!).normalize();
    side.crossVectors(axis, face).normalize();
    up.crossVectors(side, axis);
    for (let k = 0; k <= count; k++) {
      const x = ends ? 0.5 : k / count,
        turn = x * Math.PI * 2;
      if (radial)
        spot
          .set(0, 0, 0)
          .addScaledVector(side, -Math.cos(turn))
          .addScaledVector(up, Math.sin(turn));
      else spot.copy(side).multiplyScalar(x * 2 - 1);
      to.normal.push(...(radial ? spot : face).toArray());
      to.position.push(...spot.multiplyScalar(girth(t)).add(centre).toArray());
      to.uv.push(u + clamp(x, 0.002, 0.998), from + t * (tip - from));
      to.color.push(shade, shade, shade);
      const b = start + k,
        a = b - count - 1;
      if (ends) to.index.push(b - 2, b - 1, b);
      else if (i && k < count) to.index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  });
}

/** Combs one lock over the skull, from the root in `point`. */
function comb(g: Groom, cut: Cut, key: number, sections: number, depth: number) {
  const { style, parting } = g;
  const [, , long, short, rise, , curl, fall, mess] = cut;
  const r = (k: number) => hash(key * 0.37, k + (g.seed % 97));
  const knot = KNOT[style],
    dreads = style === "dreads";
  const p = point.clone(),
    d = vector(),
    first = vector(),
    spin = vector(r(1) - 0.5, r(2) - 0.5, r(3) - 0.5).normalize();
  const crown = smoothstep(p.y, 0.45, 0.85);
  let length = lerp(short, long, crown) * (0.72 + 0.5 * r(4)) * g.volume;
  if (knot) length = Math.min(length, p.distanceTo(knot) * 1.05);
  // The crest is tallest over the forehead and runs out at the nape.
  if (style === "mohawk") length *= 0.55 + 0.6 * smoothstep(p.z, -0.7, 0.5);
  // Hair that is pulled back starts as down on the forehead.
  if (tied(style)) length *= lerp(0.3, 1, smoothstep(depth - 0.06 * r(8), -0.03, 0.08));
  const floor = 1.012 + 0.03 * r(5);
  return trace(sections, (t, i) => {
    const reach = skullAt(p, n);
    const least = floor + 0.92 * shellLift(style, p, depth + t * 0.3, g.volume);
    // The band presses the hair to the head.
    const pressed = style === "headband" && Math.abs(p.y - 0.5 - p.z * 0.12) < 0.13;
    if (reach < least || pressed) awayFromSkull(p, (pressed ? floor : least) / reach);
    const { x, z } = p,
      wide = Math.abs(x);
    // Nothing hangs over the eyes, and dreads fall behind the ears.
    if (z > 0.45 && wide < 0.52) p.y = Math.max(p.y, 0.47);
    if (dreads && p.y < 0.2) p.z = Math.min(z, -0.12);
    point.copy(p);
    if (knot) d.subVectors(knot, p);
    else if (style === "medium") {
      if (z < -0.35) d.set(x * 0.5, -1, -0.35);
      else
        d.set(
          Math.sign(x - parting * 0.32 + (r(6) - 0.5) * 0.05),
          0.12 - wide * 0.9,
          0.2 - wide * 1.1,
        );
    } else if (style === "headband") d.set(x * 0.25, 0.1 - 1.4 * smoothstep(-z, 0, 0.8), -1);
    else if (dreads) d.set(x * 0.9 + (r(6) - 0.5) * 0.5, -0.1, -0.55);
    else if (style === "mohawk") d.set(0, 0.2, -0.45);
    else {
      // Away from the whorl on the crown: forward over the brow, down the sides.
      d.set(x - parting * 0.3, p.y - 1.1, z + 0.5);
      d.addScaledVector(up.crossVectors(n, d), 0.35 * Math.sign(parting || 1));
      d.x += parting * 0.5 * crown;
    }
    const stand =
      rise *
      (style === "medium"
        ? 0.25 + 0.75 * crown
        : style === "short"
          ? 0.35 + 0.9 * smoothstep(z, 0, 0.6) * crown
          : 1);
    d.addScaledVector(n, -d.dot(n))
      .normalize()
      .addScaledVector(spin, mess)
      .addScaledVector(n, stand * (curl ? 1 : Math.max(0, 1 - t * 1.7)));
    d.y -= fall * t * (1 + crown);
    if (dreads)
      d.lerp(
        up.set(x * 0.1, -1, -0.12 - smoothstep(z, -0.3, 0.2)),
        smoothstep(t + 0.6 * (1 - crown), 0.2, 0.55),
      );
    // A curl goes on turning the way it began, along an axis that lies down.
    if (curl) {
      if (!i) {
        first.copy(d).normalize();
        spin.addScaledVector(n, -spin.dot(n) * 0.8).normalize();
      }
      d.copy(first)
        .applyAxisAngle(spin, curl * i * (5 / sections) * (0.8 + 0.4 * r(7)))
        .addScaledVector(spin, 0.35);
    }
    p.addScaledVector(d.normalize(), length / sections);
  });
}

/** Covers the scalp with locks. `loose` grows what swings free of the head. */
export function growHair(to: Growth, g: Groom, loose = false) {
  const { style, triangles } = g;
  const { sin, cos, min, sign, floor } = Math;
  const cut = CUTS[style],
    fine = g.sections > 4;
  if (style === "braids") {
    // Cornrows from the forehead to the nape, and plaits that go on from there.
    const radial = fine ? 6 : 4,
      steps = floor(triangles / (22 * radial));
    for (let row = 0; row < 11; row++) {
      const x = row / 5 - 1,
        lane = Math.tan(x * 1.12);
      let from = 0;
      while (from < 2 && g.depthAt(...laneAt(lane, from)) < 0.03) from += 0.02;
      const path = trace(steps, (t) => {
        laneAt(lane * (loose ? 0.9 : 1 - 0.1 * t), loose ? 2.05 : lerp(from, 2.1, t));
        if (loose) {
          point.set(
            x * (0.6 + 0.3 * sin(t * 2.2)),
            point.y - t * (1.05 + 0.12 * sin(row * 3)),
            point.z * (1.06 + 0.14 * sin(t * 2.4)) - 0.02,
          );
          n.set(x * 0.5, 0, -1).normalize();
        } else {
          skullAt(point, n);
          point.addScaledVector(n, 0.035);
        }
      });
      addLock(
        to,
        path,
        (t) =>
          (0.052 + 0.007 * sin(t * steps * 2.1)) *
          (loose ? 1 - 0.55 * t ** 4 : smoothstep(t, -0.03, 0.04)),
        PLAIT_U + row,
        0.95,
        radial,
      );
    }
    return;
  }
  const rope = style === "dreads",
    knot = KNOT[style];
  if (!cut || loose !== (rope || (loose && style === "ponytail"))) return;
  const radial = rope ? (fine ? 5 : 4) : 0;
  // A curl needs more bends than a straight lock.
  const sections = g.sections + (style === "afro" ? -1 : rope || cut[6] ? 2 : cut[2] > 0.9 ? 1 : 0);
  const each = rope ? sections * radial * 2 : 2 * sections - 1;
  if (knot && loose) {
    const count = floor(triangles / each),
      way = sign(g.parting || 1);
    for (let k = 0; k < count; k++) {
      const turn = k * 2.39996,
        ring = Math.sqrt((k + 0.5) / count),
        long = 0.82 + 0.3 * hash(k, 5);
      const path = trace(sections, (along) => {
        const t = along * long;
        const girth = ring * (0.09 + 0.17 * sin(min(1, t * 1.5) * 1.9)) * (1 - 0.45 * t);
        n.set(cos(turn), sin(turn) * 0.4, -Math.abs(sin(turn))).normalize();
        point.set(
          way * (0.25 * t + 1.25 * t * t) + cos(turn) * girth,
          knot.y + 0.34 * sin(min(1, t * 2.6) * 1.57) - 2.3 * t ** 1.8,
          knot.z - 0.5 * sin(min(1, t * 1.7) * 2.2) + sin(turn) * girth,
        );
      });
      addLock(to, path, (t) => 0.08 - 0.032 * t, 2 + (k % 48), 0.55 + 0.45 * ring, 0, 0.8);
    }
    return;
  }
  const wound = style === "bun" ? floor(triangles / each / 7) : 0;
  const short = style === "short",
    afro = style === "afro";
  // Short ribbons share few corners: a budget of vertices comes first for them.
  const count = floor((triangles * (short || afro ? 0.72 : 1)) / each) - wound;
  for (let k = 0, tries = 0; k < count && tries < count * 9; tries++) {
    const r = (salt: number) => hash(tries, salt);
    const angle = (tries * 0.5698403 + (g.seed % 7) * 0.13) * Math.PI * 2;
    // More on top, where the cut is long, than on clipped sides.
    const y = 1.13 - 1.62 * fract(tries * 0.7548777 + 0.5) ** (short || cut[6] ? 1.25 : 1);
    const depth = g.depthAt(y, angle),
      low = 1 - smoothstep(y, 0.3, 0.62);
    // Clippers thin the sides of a short cut; an afro is trimmed clear of the ears.
    if (depth < (tied(style) ? -0.045 : 0.01) + 0.07 * r(2) ** 2 + (afro ? 0.27 * low : 0))
      continue;
    if (short && low > r(9) * 0.8 && (low > 0.5 || depth < 0.25)) continue;
    // Nothing is combed across an ear.
    if (tied(style) && y < 0.18 && cos(angle) > -0.2) continue;
    const high = y - SKULL.y,
      flat = Math.sqrt(1 - min(0.999, Math.abs(high) / tall(high)) ** 2);
    point.set(sin(angle) * flat * WIDE, y, SKULL.z + cos(angle) * flat * DEEP);
    awayFromSkull(point, 1 / skullAt(point, n));
    if (style === "mohawk" && Math.abs(point.x) > 0.2 - 0.05 * r(3)) continue;
    k++;
    // Fine hair at the edge, full locks behind it.
    const broad =
      cut[5] *
      (0.75 + 0.5 * r(4)) *
      (rope
        ? 1
        : (short ? 1 - 0.6 * low : 1) *
          lerp(tied(style) ? 0.1 : 0.5, 1, smoothstep(depth, tied(style) ? -0.02 : 0, 0.16)));
    addLock(
      to,
      comb(g, cut, tries, sections, depth),
      (t) =>
        broad *
        (rope
          ? (0.8 + 0.25 * r(floor(t * 9)) - 0.35 * t ** 3) * (t === 1 ? 0.3 : 1)
          : (0.75 + 0.5 * sin(min(1, t * 1.5) * 1.6)) * (tied(style) ? min(1, 0.4 + 3 * t) : 1)),
      (rope ? DREAD_U : 2) + (k % 48),
      0.82 + 0.18 * r(6),
      radial,
      cut[6] ? 0.66 : 1,
      // What lies under other locks shows no dark foot.
      tied(style) ? 0.36 : 0,
    );
  }
  for (let k = 0; k < wound; k++) {
    // The knot itself: locks wound round it, each on a slant of its own.
    const tilt = (hash(k, 7) - 0.5) * 1.54,
      begin = hash(k, 8) * 6.3;
    const path = trace(sections, (t) => {
      const turn = begin + t * 2.4;
      n.set(cos(turn) * cos(tilt), sin(tilt), sin(turn) * cos(tilt));
      n.applyAxisAngle(side.set(1, 0, 0), -0.5);
      point.copy(n).multiplyScalar(0.3).add(knot!);
    });
    addLock(to, path, () => 0.075, 2 + (k % 48));
  }
}

/** A cornrow runs in a plane of its own, `t` from the brow over the crown to the
 * nape. Moves `point` there and returns its height and angle. */
function laneAt(x: number, t: number): [number, number] {
  const turn = 0.25 + t * 1.5,
    high = Math.sin(turn);
  point.set(x * 0.95, high * (high > 0 ? 0.79 : 1.35), Math.cos(turn) * DEEP).add(SKULL);
  awayFromSkull(point, 1 / skullAt(point, n));
  return [point.y, Math.atan2(point.x, point.z - SKULL.z)];
}
