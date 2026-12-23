import { buildTurfTile } from "./turf-tile";

self.onmessage = (event: MessageEvent<{ size: number }>) => {
  if (!event.isTrusted || (event.origin && event.origin !== self.location.origin)) return;
  const bytes = buildTurfTile(event.data.size);
  self.postMessage(bytes, { transfer: [bytes.buffer] });
};
