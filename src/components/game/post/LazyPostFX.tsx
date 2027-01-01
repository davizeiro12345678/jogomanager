import { useRef, type ComponentProps } from "react";
import { hasPendingStaticBatches } from "../stadium/static-batch-context";
import { ComposedOutput } from "./ComposedOutput";
import { loadPostEffects } from "./preload-postfx";
import type { PostFX as PostEffectsComponent } from "./PostFX";

export type { PostMoment, PostQuality, PostTime } from "./PostFX";

/**
 * Low quality and native WebGPU paths do not download WebGL postprocessing. Their
 * match also waits for its programs: compiling them on first use stopped the page
 * for three seconds on a shared video chip.
 */
export function PostFX(props: ComponentProps<typeof PostEffectsComponent>) {
  const enabled = props.quality !== "baixa";
  // The effects keep their last look while the canvas is prepared to replace them.
  const active = useRef(props);
  if (enabled) active.current = props;
  return (
    <ComposedOutput
      enabled={enabled}
      load={loadPostEffects}
      holdStart
      joining={hasPendingStaticBatches}
      warm={(module, gl) => {
        // Only this level draws its picture by hand; the full stack prepares itself.
        return active.current.quality === "media" ? module.warmLeanPicture(gl) : undefined;
      }}
    >
      {({ PostFX: PostEffects }) => <PostEffects {...active.current} />}
    </ComposedOutput>
  );
}
