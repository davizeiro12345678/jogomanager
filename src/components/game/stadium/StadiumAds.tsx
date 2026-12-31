import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { useVisual } from "@/game/visual-settings";
import { adTexture, retainAdTexture } from "./textures/ads";

const LED_PROGRAM_KEY = () => "broadcast-led-goool-v6";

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
  const visual = useVisual();
  const sponsors = visual.sponsors;
  const showEndBoards = visual.quality === "alta" || visual.quality === "cinema";
  const key = sponsors.join(",");
  const tex = useMemo(
    () => adTexture(homeColor, awayColor, key ? key.split(",") : []),
    [homeColor, awayColor, key],
  );
  const matA = useRef<THREE.MeshStandardMaterial>(null);
  useEffect(() => retainAdTexture(tex), [tex]);
  const matB = useRef<THREE.MeshStandardMaterial>(null);
  const matEndA = useRef<THREE.MeshStandardMaterial>(null);
  const matEndB = useRef<THREE.MeshStandardMaterial>(null);
  const len = (FIELD_X + 8) * 2;
  const endLen = (FIELD_Z + 4.9) * 2;
  const ledUniforms = useMemo(
    () => ({
      ledTime: { value: 0 },
      ledGoalPulse: { value: 0 },
      ledHome: { value: new THREE.Color("#ffffff") },
      ledAway: { value: new THREE.Color("#ffffff") },
    }),
    [],
  );
  useEffect(() => {
    ledUniforms.ledHome.value.set(homeColor);
    ledUniforms.ledAway.value.set(awayColor);
  }, [ledUniforms, homeColor, awayColor]);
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
      uniform vec3 ledHome;
      uniform vec3 ledAway;
      float ledRect(vec2 p, vec2 lo, vec2 hi) {
        vec2 aa = max(fwidth(p), vec2(0.004));
        vec2 a = smoothstep(lo - aa, lo + aa, p);
        vec2 b = 1.0 - smoothstep(hi - aa, hi + aa, p);
        return a.x * a.y * b.x * b.y;
      }
      // Repeated G O O O L !, rasterised directly in the existing LED draw.
      float ledGoalText(vec2 uv) {
        vec2 word = vec2(fract(uv.x * 8.0) * 6.0, uv.y);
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
        `#include <emissivemap_fragment>
      vec2 diodeUv = vLedUv * vec2(440.0, 9.0);
      float diodeVisibility = 1.0 - smoothstep(0.3, 1.0, max(fwidth(diodeUv).x, fwidth(diodeUv).y));
      vec2 diode = sin(diodeUv * 6.28318);
      float diodeShimmer = diode.x * diode.y * 0.025 * diodeVisibility;
      float ledFacing = abs(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance *= (1.0 + diodeShimmer) * mix(0.72, 1.0, smoothstep(0.0, 0.45, ledFacing));
      float goalWave = 0.5 + 0.5 * sin(vLedUv.x * 30.0 - ledTime * 7.0);
      vec3 goalColor = mix(ledHome, ledAway, goalWave);
      float goalText = ledGoalText(vLedUv);
      float goalAmount = clamp(ledGoalPulse, 0.0, 1.0);
      totalEmissiveRadiance = mix(totalEmissiveRadiance,
        goalColor * (0.32 + goalWave * 0.22) + vec3(goalText) * 1.15, goalAmount);
      diffuseColor.rgb = mix(diffuseColor.rgb, goalColor * 0.3 + vec3(goalText) * 0.6, goalAmount);`,
      );
    },
    [ledUniforms],
  );
  const ledProgramKey = LED_PROGRAM_KEY;

  const texA = useMemo(() => {
    if (!tex) return null;
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(3, 1);
    return t;
  }, [tex]);
  const texB = useMemo(() => {
    if (!tex) return null;
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(3, 1);
    t.offset.x = 0.5;
    return t;
  }, [tex]);
  useEffect(
    () => () => {
      texA?.dispose();
      texB?.dispose();
    },
    [texA, texB],
  );

  const flickerClock = useRef(0);
  useFrame(({ clock }, delta) => {
    ledUniforms.ledTime.value = clock.elapsedTime;
    ledUniforms.ledGoalPulse.value = goalPulse?.current ?? 0;
    if (texA) texA.offset.x = (texA.offset.x + delta * 0.05) % 1;
    if (texB) texB.offset.x = (texB.offset.x - delta * 0.05 + 1) % 1;
    // The LED scroll remains smooth; emissive uniform changes only at 10 Hz.
    // This removes redundant material writes on 60/120 FPS devices.
    flickerClock.current += delta;
    if (flickerClock.current < 0.1) return;
    flickerClock.current %= 0.1;
    const baseGlow = night ? 0.88 : 0.66;
    const flick = baseGlow + Math.sin(clock.elapsedTime * 2.4) * 0.015;
    if (matA.current) matA.current.emissiveIntensity = flick;
    if (matB.current) matB.current.emissiveIntensity = flick;
    if (matEndA.current) matEndA.current.emissiveIntensity = flick;
    if (matEndB.current) matEndB.current.emissiveIntensity = flick;
  });

  if (!texA || !texB) return null;

  return (
    <group>
      {[
        { z: -(FIELD_Z + 5), rot: 0, m: matA, t: texA },
        { z: FIELD_Z + 5, rot: Math.PI, m: matB, t: texB },
      ].map((s, i) => (
        <mesh key={i} position={[0, 0.62, s.z]} rotation={[0, s.rot, 0]}>
          <boxGeometry args={[len, 1.24, 0.22]} />
          <meshStandardMaterial
            ref={s.m}
            map={s.t}
            emissiveMap={s.t}
            color="#ffffff"
            emissive="#ffffff"
            emissiveIntensity={night ? 0.88 : 0.66}
            roughness={0.35}
            toneMapped={false}
            onBeforeCompile={compileLed}
            customProgramCacheKey={ledProgramKey}
          />
        </mesh>
      ))}
      {showEndBoards &&
        [
          { x: -(FIELD_X + 5), rot: Math.PI / 2, m: matEndA, t: texA },
          { x: FIELD_X + 5, rot: -Math.PI / 2, m: matEndB, t: texB },
        ].map((s, i) => (
          <mesh key={`end-${i}`} position={[s.x, 0.62, 0]} rotation={[0, s.rot, 0]}>
            <boxGeometry args={[endLen, 1.24, 0.22]} />
            <meshStandardMaterial
              ref={s.m}
              map={s.t}
              emissiveMap={s.t}
              color="#ffffff"
              emissive="#ffffff"
              emissiveIntensity={night ? 0.88 : 0.66}
              roughness={0.35}
              toneMapped={false}
              onBeforeCompile={compileLed}
              customProgramCacheKey={ledProgramKey}
            />
          </mesh>
        ))}
    </group>
  );
}
