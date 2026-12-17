import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { expect, it } from "vitest";

const decoderPath = "../../../public/basis/csp-v1/";

function readAsset(path: string) {
  return readFileSync(new URL(path, import.meta.url));
}

it("decodes the pitch KTX2 mip chain with WebAssembly and no dynamic JavaScript", async () => {
  const context = createContext(
    {
      console,
      TextDecoder,
      wasmBinary: readAsset(decoderPath + "basis_transcoder.wasm"),
      pitchBytes: readAsset("../../../public/textures/surface-v1/grass-checker-albedo.ktx2"),
    },
    { codeGeneration: { strings: false, wasm: true } },
  );
  runInContext(readAsset(decoderPath + "basis_transcoder.js").toString("utf8"), context);
  const results: number[] = await runInContext(
    `(async () => {
      const basis = await BASIS({ wasmBinary });
      basis.initializeBasis();
      const texture = new basis.KTX2File(new Uint8Array(pitchBytes));
      try {
        if (!texture.isValid() || !texture.startTranscoding()) {
          throw new Error("Could not initialize the pitch texture");
        }
        const rgba32 = 13;
        const sizes = [];
        for (let mip = 0; mip < texture.getLevels(); mip++) {
          const bytes = texture.getImageTranscodedSizeInBytes(mip, 0, 0, rgba32);
          const rgba = new Uint8Array(bytes);
          if (!texture.transcodeImage(rgba, mip, 0, 0, rgba32, 0, -1, -1)) {
            throw new Error("Could not decode mip " + mip);
          }
          sizes.push(bytes);
        }
        return sizes;
      } finally {
        texture.close();
        texture.delete();
      }
    })()`,
    context,
  );
  expect(results).toEqual(Array.from({ length: 11 }, (_, mip) => 4 * (1024 >> mip) ** 2));
});
