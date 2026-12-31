import {
  CROWD_ATLAS_HEIGHT,
  CROWD_ATLAS_WIDTH,
  paintCrowdAtlas,
  type CrowdAtlasInput,
} from "./crowd-atlas";

self.onmessage = (event: MessageEvent<CrowdAtlasInput>) => {
  if (
    event.isTrusted === false ||
    (typeof event.origin === "string" &&
      event.origin !== "" &&
      event.origin !== self.location?.origin)
  )
    return;
  const data = event.data;
  if (!data || typeof data !== "object") {
    self.postMessage(null);
    return;
  }
  try {
    const detail = data.detail === 2 ? 2 : 1;
    const canvas = new OffscreenCanvas(CROWD_ATLAS_WIDTH * detail, CROWD_ATLAS_HEIGHT * detail);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Crowd atlas canvas unavailable");
    paintCrowdAtlas(ctx, data);
    const bitmap = canvas.transferToImageBitmap();
    self.postMessage(bitmap, [bitmap]);
  } catch {
    self.postMessage(null);
  }
};
