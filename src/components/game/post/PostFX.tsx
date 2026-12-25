import { use, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  EffectComposer,
  EffectComposerContext,
  EffectGroup,
  Bloom,
  Vignette,
  N8AO,
  SMAA,
  BrightnessContrast,
  ChromaticAberration,
  DepthOfField,
  HueSaturation,
  Noise,
  groupPasses,
} from "@react-three/postprocessing";
import { BlendFunction, type DepthOfFieldEffect, type Pass } from "postprocessing";
import * as THREE from "three";
import { focusRangeAt, postPreset } from "./presets";
import type { PostMoment, PostQuality, PostTime } from "./presets";
import { FilmCurve } from "./FilmCurve";
import { GradeLut } from "./GradeLut";
import { prepareSleepingPasses } from "./sleeping-passes";
import type { GradeMoment, GradeTime, GradeWeather } from "@/game/graphics/grade";
import { prepareOnLiveContext } from "@/game/composed-output";
import { HdrSanitize } from "@/components/game/postfx/HdrSanitize";

export type { PostMoment, PostQuality, PostTime };

/** Keeps the lens on the focused player while the camera moves around him. */
function FocusTargetSync({
  depthRef,
  focusTarget,
}: {
  depthRef: RefObject<DepthOfFieldEffect | null>;
  focusTarget: THREE.Vector3;
}) {
  const camera = useThree((state) => state.camera);
  useFrame(() => {
    const effect = depthRef.current;
    if (!effect?.target) return;
    effect.target.copy(focusTarget);
    effect.cocMaterial.focusRange = focusRangeAt(camera.position.distanceTo(focusTarget));
  });
  return null;
}

/**
 * The composer ends with a full-screen copy whenever a switchable pass could be
 * the last one. Here the last pass never switches off, so the copy is waste.
 */
const skipFinalCopy = (pass: Pass | null) => {
  if (pass) groupPasses.delete(pass);
};

type OcclusionPass = Pass & {
  autoDetectTransparency: boolean;
  configuration: { transparencyAware: boolean };
};

/**
 * The occlusion pass draws every transparent thing of the match twice more per
 * frame, only to leave it unshaded. Nets and flags look the same without that,
 * and the cinema cameras ran a fifth slower with it.
 */
const plainOcclusion = (pass: OcclusionPass | null) => {
  if (pass) {
    pass.autoDetectTransparency = false;
    pass.configuration.transparencyAware = false;
  }
  skipFinalCopy(pass);
};

/** Only the lens reads depth; without it, copying the depth buffer is waste. */
function DepthCopy({ needed }: { needed: boolean }) {
  const { composer } = use(EffectComposerContext);
  useLayoutEffect(() => {
    const scenePass = composer.passes[0];
    if (scenePass) scenePass.needsDepthBlit = needed;
  }, [composer, needed]);
  return null;
}

/** The match settles first: no goal comes in its first second. */
const PREPARE_AFTER_MS = 1000;

/**
 * Gets the lens ready during live play, long before a goal switches it on, and
 * again whenever something throws that work away: a new picture size frees the
 * targets, a new sample count rebuilds the occlusion, a lost context both.
 */
function PrepareSleepingPasses({ liveDirector }: { liveDirector: boolean }) {
  const gl = useThree((state) => state.gl);
  const { width, height } = useThree((state) => state.size);
  const dpr = useThree((state) => state.viewport.dpr);
  const { composer, scene, camera } = use(EffectComposerContext);
  useEffect(() => {
    let abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const cancel = () => {
      clearTimeout(timer);
      abort.abort();
    };
    const start = () => {
      cancel();
      const { signal } = (abort = new AbortController());
      timer = setTimeout(() => {
        void prepareOnLiveContext(gl.getContext(), gl.domElement, signal, () =>
          prepareSleepingPasses(gl, composer, scene, camera, signal),
        );
      }, PREPARE_AFTER_MS);
    };
    start();
    gl.domElement.addEventListener("webglcontextrestored", start);
    return () => {
      gl.domElement.removeEventListener("webglcontextrestored", start);
      cancel();
    };
  }, [gl, composer, scene, camera, width, height, dpr, liveDirector]);
  return null;
}

/**
 * Pós-processamento estilo transmissão de TV.
 *
 * A calibração vive em `presets.ts`; aqui montamos as passagens conforme o
 * nível de qualidade:
 *  - baixa : nenhuma passagem (aparelho fraco desenha o quadro cru)
 *  - média : bloom, cor e vinheta em meia resolução
 *  - alta  : oclusão de contato, bloom, foco seletivo em replay/gol, cor,
 *            granulado, vinheta e anti-serrilhado
 *
 * O momento (jogo, gol, replay) só liga, desliga e regula passes já montados.
 * Montar ou recriar um deles no gol parava a partida por meio segundo.
 */
export function PostFX({
  quality,
  replay = false,
  moment,
  time = "dia",
  intensity = 1,
  cinematic = false,
  liveDirector = false,
  grading,
  focusTarget,
  antialias = true,
}: {
  quality: PostQuality;
  replay?: boolean;
  moment?: PostMoment;
  time?: PostTime;
  intensity?: number;
  /** Ativa o tratamento de lente do modo Cinema/Diretor mesmo fora de um gol. */
  cinematic?: boolean;
  /** The director camera uses lighter N8AO sampling than the cinema ones. */
  liveDirector?: boolean;
  /**
   * Correção de cor por LUT 3D. Quando ausente, nenhum passe extra é montado —
   * é assim que o caminho WebGPU e a qualidade baixa ficam sem custo nenhum.
   */
  grading?: { time: GradeTime; weather: GradeWeather; moment: GradeMoment } | undefined;
  /** The world point the lens keeps sharp in a goal or replay. */
  focusTarget: THREE.Vector3;
  /** A canvas with native MSAA does not need a second antialias pass or SMAA images. */
  antialias?: boolean;
}) {
  const m: PostMoment = moment ?? (replay ? "replay" : "match");
  const p = useMemo(() => postPreset(quality, m, time, intensity), [quality, m, time, intensity]);
  const ab = useMemo(() => new THREE.Vector2(p.aberration, p.aberration * 1.4), [p.aberration]);
  const depth = useRef<DepthOfFieldEffect>(null);

  if (quality === "baixa") return null;

  if (quality === "media") {
    return (
      <EffectComposer key="media" enableNormalPass={false} multisampling={0}>
        <DepthCopy needed={false} />
        <HdrSanitize />
        <Bloom
          levels={5}
          intensity={Math.max(0.04, p.bloom * 0.55)}
          luminanceThreshold={p.bloomThreshold}
          luminanceSmoothing={0.16}
          mipmapBlur
        />
        {grading ? <></> : <HueSaturation saturation={p.saturation * 1.25} hue={p.hue} />}
        {grading ? (
          <></>
        ) : (
          <BrightnessContrast brightness={p.brightness + 0.012} contrast={p.contrast * 1.2} />
        )}
        <FilmCurve />
        {grading ? (
          <GradeLut time={grading.time} weather={grading.weather} moment={grading.moment} />
        ) : (
          <></>
        )}
        <Vignette offset={0.3} darkness={p.vignette * 0.7} />
        {antialias ? <SMAA /> : <></>}
      </EffectComposer>
    );
  }

  const cinema = cinematic || m !== "match";

  return (
    <>
      {p.dof > 0 ? <FocusTargetSync depthRef={depth} focusTarget={focusTarget} /> : null}
      <EffectComposer
        // Sem trocar a key por momento: remontar o compositor piscava a tela.
        key="alta"
        // N8AO reconstructs its normals from depth; the remaining lens effects
        // also use depth/color. An unused NormalPass redrew the complete scene.
        enableNormalPass={false}
        multisampling={0}
      >
        <DepthCopy needed={cinema} />
        <PrepareSleepingPasses liveDirector={liveDirector} />
        <N8AO
          ref={plainOcclusion}
          enabled={cinema}
          color="#0b1016"
          aoRadius={0.6}
          distanceFalloff={0.85}
          intensity={1.55 * (time === "noite" ? 1.1 : 1)}
          aoSamples={liveDirector ? 6 : 8}
          denoiseSamples={liveDirector ? 2 : 4}
          halfRes
          screenSpaceRadius={false}
        />
        <EffectGroup ref={skipFinalCopy} enabled={p.dof > 0}>
          <DepthOfField ref={depth} target={focusTarget} bokehScale={p.dof} />
        </EffectGroup>
        <EffectGroup ref={skipFinalCopy} enabled={cinema}>
          <ChromaticAberration offset={ab} radialModulation modulationOffset={0.35} />
          <Noise opacity={p.grain} blendFunction={BlendFunction.OVERLAY} />
        </EffectGroup>
        <HdrSanitize />
        <Bloom
          levels={cinematic ? 6 : 5}
          intensity={Math.max(0.05, p.bloom)}
          luminanceThreshold={Math.max(0.82, p.bloomThreshold)}
          luminanceSmoothing={0.16}
          radius={0.72}
          mipmapBlur
        />
        {grading ? <></> : <HueSaturation saturation={p.saturation} hue={p.hue} />}
        {grading ? <></> : <BrightnessContrast brightness={p.brightness} contrast={p.contrast} />}
        {/* Uma LUT 3D substitui brilho/contraste/saturação/temperatura de uma vez */}
        <FilmCurve />
        {grading ? (
          <GradeLut time={grading.time} weather={grading.weather} moment={grading.moment} />
        ) : (
          <></>
        )}
        <Vignette offset={cinema ? 0.15 : 0.26} darkness={p.vignette} />
        {/* On its own, after the film curve: mixed in scene light, a pixel half
            white line and half grass still comes out white and keeps the stairs. */}
        {antialias ? (
          <EffectGroup ref={skipFinalCopy}>
            <SMAA />
          </EffectGroup>
        ) : (
          <></>
        )}
      </EffectComposer>
    </>
  );
}
