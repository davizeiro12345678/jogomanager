import {
  CROWD_ATLAS_HEIGHT,
  CROWD_ATLAS_WIDTH,
  paintCrowdAtlas,
  type CrowdAtlasInput,
} from "./crowd-atlas";

self.onmessage = ({ data }: MessageEvent<CrowdAtlasInput>) => {
  try {
    const canvas = new OffscreenCanvas(CROWD_ATLAS_WIDTH, CROWD_ATLAS_HEIGHT);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Crowd atlas canvas unavailable");
    paintCrowdAtlas(ctx, data);
    const bitmap = canvas.transferToImageBitmap();
    self.postMessage(bitmap, [bitmap]);
  } catch {
    self.postMessage(null);
  }
};
