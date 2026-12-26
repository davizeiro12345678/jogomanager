import { useEffect, useMemo, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { LED_ADVERTS, LED_MESH_GLSL, ledSlide } from "@/game/stadium-led";
import { useVisual } from "@/game/visual-settings";
import { crowdSceneState } from "./crowd-reaction-context";
import { useReducedMotionRef } from "./crowd-reduced-motion";
import { adTexture, retainAdTexture } from "./textures/ads";

const LED_PROGRAM_KEY = () => "broadcast-led-goool-v9";
const SIDE = (FIELD_X + 8) * 2;
const END = (FIELD_Z + 4.9) * 2;

/** All boards in one draw. Only the face towards the pitch shows the ribbon:
 * the cabinet reads the black first line of the texture. */
function boardRing() {
  const boards: [number, number, number, number, number][] = [
    [0, -(FIELD_Z + 5), 0, SIDE, 3],
    [0, FIELD_Z + 5, Math.PI, SIDE, 3],
    [-(FIELD_X + 5), 0, Math.PI / 2, END, 2],
    [FIELD_X + 5, 0, -Math.PI / 2, END, 2],
  ];
  const parts = boards.map(([x, z, turn, length, ribbons]) => {
    const box = new THREE.BoxGeometry(length, 1.24, 0.22);
    const uv = box.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      if (i >= 16 && i < 20) uv.setX(i, uv.getX(i) * ribbons);
      else uv.setXY(i, 0, 0);
    return box.rotateY(turn).translate(x, 0.62, z);
  });
  const ring = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return ring;
}

export function AdBoards({
  homeColor,
  awayColor,
  night = false,
  goalPulse,
}: {
  homeColor: string;
  awayColor: string;
  night?: boolean;
  goalPulse?: MutableRefObject<number> | undefined;
}) {
  // WebGPU ignores the LED shader: its ribbon still shows all the adverts at once.
  const webgl2 = useThree(({ gl }) => (gl as { isWebGLRenderer?: boolean }).isWebGLRenderer);
  const visual = useVisual();
  const key = visual.sponsors.join(",");
  const ring = useMemo(boardRing, []);
  useEffect(() => () => ring.dispose(), [ring]);
  const source = useMemo(
    () => adTexture(homeColor, awayColor, key ? key.split(",") : [], webgl2),
    [homeColor, awayColor, key, webgl2],
  );
  useEffect(() => retainAdTexture(source), [source]);
  const ribbon = useMemo(() => {
    const texture = source?.clone() ?? null;
    if (texture) texture.needsUpdate = true;
    return texture;
  }, [source]);
  useEffect(() => () => ribbon?.dispose(), [ribbon]);
  const ledUniforms = useMemo(
    () => ({
      ledTime: { value: 0 },
      ledGoalPulse: { value: 0 },
      ledClub: { value: new THREE.Color("#ffffff") },
    }),
    [],
  );
  const compileLed = useMemo<THREE.MeshStandardMaterial["onBeforeCompile"]>(
    () => (shader) => {
      Object.assign(shader.uniforms, ledUniforms);
      shader.vertexShader = shader.vertexShader.replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vLedUv;",
      );
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvLedUv = uv;",
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        `#include <common>
      varying vec2 vLedUv;
      uniform float ledTime;
      uniform float ledGoalPulse;
      uniform vec3 ledClub;
      ${LED_MESH_GLSL}
      vec2 aa;
      float ledRect(vec2 p, vec2 lo, vec2 hi) {
        vec2 a = smoothstep(lo - aa, lo + aa, p);
        vec2 b = 1.0 - smoothstep(hi - aa, hi + aa, p);
        return a.x * a.y * b.x * b.y;
      }
      // Repeated G O O O L !, rasterised directly in the existing LED draw.
      float ledGoalText(vec2 uv) {
        vec2 word = vec2(fract(uv.x * 4.0) * 6.0, uv.y);
        // Taken before the wrap: its jump drew a line between the letters.
        aa = max(fwidth(vec2(uv.x * 24.0, uv.y)), vec2(0.004));
        float letter = floor(word.x);
        vec2 p = vec2(fract(word.x), word.y);
        float left = ledRect(p, vec2(0.13, 0.17), vec2(0.25, 0.83));
        float top = ledRect(p, vec2(0.2, 0.71), vec2(0.76, 0.83));
        float bottom = ledRect(p, vec2(0.2, 0.17), vec2(0.76, 0.29));
        float right = ledRect(p, vec2(0.64, 0.17), vec2(0.76, 0.83));
        if (letter < 0.5) return min(1.0, left + top + bottom
          + ledRect(p, vec2(0.64, 0.17), vec2(0.76, 0.5))
          + ledRect(p, vec2(0.44, 0.43), vec2(0.76, 0.55)));
        if (letter < 3.5) return min(1.0, left + top + bottom + right);
        if (letter < 4.5) return min(1.0, left + bottom);
        return ledRect(p, vec2(0.39, 0.39), vec2(0.54, 0.83))
          + ledRect(p, vec2(0.39, 0.17), vec2(0.54, 0.29));
      }`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `// Every panel shows the same advert. The ribbon itself has no jump, so its
      // gradients keep the joints between panels sharp.
      vec2 ad = vec2(vEmissiveMapUv.x - floor(vLedUv.x * ${LED_ADVERTS}.0) / ${LED_ADVERTS}.0, vEmissiveMapUv.y);
      totalEmissiveRadiance *= textureGrad(emissiveMap, ad, dFdx(vEmissiveMapUv), dFdy(vEmissiveMapUv)).rgb;
      float goalAmount = smoothstep(0.1, 0.13, ledGoalPulse) * step(0.001, vLedUv.y);
      float goalWave = 0.5 + 0.5 * sin(vLedUv.x * 20.0 - ledTime * 5.0);
      float goalText = ledGoalText(vLedUv);
      totalEmissiveRadiance = mix(totalEmissiveRadiance,
        ledClub * (0.2 + goalWave * 0.4) + vec3(goalText) * 1.15, goalAmount);
      // Diodes four centimetres apart; a panel also dims at a grazing look.
      totalEmissiveRadiance *= ledMesh(vLedUv * vec2(1008.0, 31.0))
        * mix(0.72, 1.0, smoothstep(0.0, 0.45, abs(dot(normal, normalize(vViewPosition)))));`,
      );
    },
    [ledUniforms],
  );

  const clubs = useMemo(
    () => [new THREE.Color(homeColor), new THREE.Color(awayColor)] as const,
    [homeColor, awayColor],
  );
  const reducedMotion = useReducedMotionRef();
  useFrame(({ clock, scene }) => {
    const still = reducedMotion.current === true;
    ledUniforms.ledTime.value = still ? 0 : clock.elapsedTime;
    // The boards cheer as long as the stands do, in the colour of who scored.
    const crowd = crowdSceneState(scene)?.reaction.current;
    ledUniforms.ledGoalPulse.value = Math.max(
      goalPulse?.current ?? 0,
      crowd?.mood === "erupt" ? crowd.intensity : 0,
    );
    ledUniforms.ledClub.value.copy(crowd?.side === "away" ? clubs[1] : clubs[0]);
    if (!ribbon || !source) return;
    ribbon.offset.x = ledSlide(clock.elapsedTime, still);
    // A sponsor's logo can arrive after the first upload of this clone.
    if (ribbon.version !== source.version) ribbon.version = source.version;
  });

  if (!ribbon) return null;

  return (
    <mesh geometry={ring}>
      {/* A dark face that only emits: bright enough for the sun, soft at night. */}
      <meshStandardMaterial
        color="#090a0c"
        emissive="#ffffff"
        emissiveMap={ribbon}
        emissiveIntensity={night ? (webgl2 ? 0.8 : 1) : 1.5}
        roughness={0.42}
        onBeforeCompile={compileLed}
        customProgramCacheKey={LED_PROGRAM_KEY}
      />
    </mesh>
  );
}
