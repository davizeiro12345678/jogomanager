import type { WebGLRenderer } from "three";

import { LeanPicture } from "./lean-picture";

export { PostFX } from "./PostFX";

/** Builds the programs of the picture behind the loading state. They stay in use
 * until the release, so the picture that is mounted later finds them ready. */
export function warmLeanPicture(gl: WebGLRenderer): () => void {
  const picture = new LeanPicture({
    samples: 0,
    floats: gl.extensions.has("EXT_color_buffer_float"),
  });
  try {
    picture.prepare(gl);
  } catch (error) {
    picture.dispose();
    throw error;
  }
  return () => picture.dispose();
}
