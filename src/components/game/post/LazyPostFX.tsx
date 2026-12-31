import { useRef, type ComponentProps } from "react";
import { ComposedOutput } from "./ComposedOutput";
import { loadPostEffects } from "./preload-postfx";
import type { PostFX as PostEffectsComponent } from "./PostFX";

export type { PostMoment, PostQuality, PostTime } from "./PostFX";

/** Low quality and native WebGPU paths do not download WebGL postprocessing. */
export function PostFX(props: ComponentProps<typeof PostEffectsComponent>) {
  const enabled = props.quality !== "baixa";
  // The effects keep their last look while the canvas is prepared to replace them.
  const active = useRef(props);
  if (enabled) active.current = props;
  return (
    <ComposedOutput enabled={enabled} load={loadPostEffects}>
      {({ PostFX: PostEffects }) => <PostEffects {...active.current} />}
    </ComposedOutput>
  );
}
