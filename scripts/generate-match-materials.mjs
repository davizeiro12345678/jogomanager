/**
 * Deterministic source for the match materials. Run with Node and the absolute
 * path of ktx2-encoder 0.6.0's dist/node/index.js. The encoder is offline only.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { IcosahedronGeometry, Vector3 } from "three";

const encoderPath = process.argv[2];
if (!encoderPath) throw new Error("Pass the path to ktx2-encoder 0.6.0");
const { encodeToKTX2 } = await import(pathToFileURL(encoderPath));
const output = new URL("../public/textures/match-v2/", import.meta.url);
await mkdir(output, { recursive: true });

const TAU = 2 * Math.PI;
const clamp = (value) => Math.max(0, Math.min(1, value));
const curve = (value) => {
  const x = clamp(value);
  return x * x * (3 - 2 * x);
};
const byte = (n) => Math.max(0, Math.min(255, Math.round(n)));
const patterns = {
  checker: [0, 7, true, false],
  stripes: [0, 7, false, false],
  rings: [0, 0, false, true],
  diagonal: [0.58, 8, true, false],
  wide: [0, 4, false, false],
  diamond: [Math.PI / 4, 7, true, false],
  fine: [0, 13, true, false],
  spiral: [0.18, 6, true, true],
  bands: [Math.PI / 2, 4, false, false],
};

function random(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

// Periodic correlated grains are reusable across colour, relief and roughness.
function smoothNoise(width, height, seed) {
  const next = random(seed);
  const grid = Float32Array.from({ length: width * height }, () => next() * 2 - 1);
  return (u, v) => {
    u = (u - Math.floor(u)) * width;
    v = (v - Math.floor(v)) * height;
    const x = Math.floor(u),
      y = Math.floor(v);
    const a = curve(u - x),
      b = curve(v - y),
      x1 = (x + 1) % width,
      y1 = (y + 1) % height;
    const top = grid[y * width + x] * (1 - a) + grid[y * width + x1] * a;
    const bottom = grid[y1 * width + x] * (1 - a) + grid[y1 * width + x1] * a;
    return top * (1 - b) + bottom * b;
  };
}

function image(width, height, paint) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const [r, g, b] = paint((x + 0.5) / width, (y + 0.5) / height);
      data[i] = byte(r);
      data[i + 1] = byte(g);
      data[i + 2] = byte(b);
      data[i + 3] = 255;
    }
  return { data, width, height };
}

async function save(name, pixels, color = false, normal = false) {
  const encoded = await encodeToKTX2(pixels.data, {
    imageDecoder: async () => pixels,
    generateMipmap: true,
    isUASTC: normal,
    isNormalMap: normal,
    isPerceptual: color,
    isSetKTX2SRGBTransferFunc: color,
    qualityLevel: 160,
    compressionLevel: 1,
    needSupercompression: normal,
    enableRDO: normal,
    rdoQualityLevel: 1.7,
    uastcLDRQualityLevel: 1,
  });
  // Basis defaults to BT.709 primaries even for non-color data. KTX DFD
  // byte 13 is colourPrimaries, which is unspecified for scalar/vector maps.
  const buffer = Buffer.from(encoded);
  const dfd = buffer.readUInt32LE(48);
  if (!color) buffer[dfd + 13] = 0;
  if (buffer[dfd + 14] !== (color ? 2 : 1))
    throw new Error("Unexpected transfer function for " + name);
  if (buffer.readUInt32LE(40) !== Math.log2(Math.max(pixels.width, pixels.height)) + 1)
    throw new Error("Incomplete mip chain for " + name);
  await writeFile(new URL(name + ".ktx2", output), buffer);
  console.log(name, buffer.length);
}

const moisture = smoothNoise(9, 6, 511);
const shoots = smoothNoise(103, 65, 897);
const leaf = smoothNoise(389, 233, 962);
const thatch = smoothNoise(34, 19, 194);
function pitch(u, v, [angle, cuts, cross, rings]) {
  const x = u - 0.5,
    z = (v - 0.5) * 0.648;
  const a = x * Math.cos(angle) + z * Math.sin(angle);
  const b = z * Math.cos(angle) - x * Math.sin(angle);
  const macro = moisture(u, v);
  const edge = thatch(u, v);
  const primary = cuts ? Math.tanh(5 * Math.sin(TAU * (a * cuts + 0.012 * edge))) : 0;
  const secondary = cross ? Math.tanh(3 * Math.sin(TAU * b * cuts)) * 0.31 : 0;
  const curved = rings ? Math.tanh(3 * Math.sin(TAU * (Math.hypot(x, z) * 13 - a * 0.33))) : 0;
  const stripe = primary + secondary + curved * (cuts ? 0.63 : 1);
  const divot =
    curve((edge - 0.42) * 1.5) *
    (Math.exp(-(((0.5 - Math.abs(x)) * 18) ** 2)) * Math.exp(-((z * 9) ** 2)) * 0.72 + 0.28);
  const micro = shoots(u, v) * 5.4 + leaf(u, v) * 4.1;
  return [
    57 + 6.2 * stripe + 9 * macro + micro + 21 * divot,
    104 + 8.8 * stripe + 9 * macro + micro - 8 * divot,
    46 + 4.1 * stripe + 4 * macro + micro * 0.65 + 5 * divot,
  ];
}

const plant = smoothNoise(29, 20, 78315);
const scatter = smoothNoise(53, 57, 78316);
const fibres = (u, v) => {
  const patch = plant(u, v),
    noise = scatter(u, v);
  const blade = Math.sin(TAU * (u * 73 + v * 11 + patch * 0.48));
  const fine = Math.sin(TAU * (u * 119 - v * 38 + noise * 0.25));
  return 0.48 * blade + 0.21 * fine + 0.31 * patch;
};
const aggregate = smoothNoise(108, 113, 101);
const concreteCloud = smoothNoise(13, 11, 102);
const waterTrace = smoothNoise(64, 4, 109);
function concrete(u, v) {
  const grit = aggregate(u, v),
    cloud = concreteCloud(u, v);
  const drain = Math.min(v, 1 - v);
  const panel = Math.min(u, 1 - u, drain);
  const seam = 1 - curve(panel * 240);
  const runoff = Math.max(waterTrace(u, v), 0) ** 3 * (1 - curve(drain * 4));
  const hole = curve((grit - 0.46) * 2);
  return { grit, cloud, seam, runoff, hole };
}
const garmentVariation = smoothNoise(20, 21, 595);
function garment(u, v) {
  const grain = garmentVariation(u, v);
  const chain = Math.sin(TAU * (u * 57 + 0.32 * Math.sin(TAU * v * 42)));
  const loop = Math.cos(TAU * v * 42);
  const ventilation = curve((chain * loop - 0.38) * 1.5);
  return chain * 0.42 + loop * 0.13 - 0.72 * ventilation + 0.13 * grain;
}
const follicle = smoothNoise(97, 94, 195);
const dermis = smoothNoise(28, 25, 289);
const pores = (u, v) => 0.22 * dermis(u, v) - 0.7 * curve((follicle(u, v) - 0.21) * 1.5) ** 2;
const hairBend = smoothNoise(8, 15, 98);
const hairWear = smoothNoise(31, 12, 99);
const hair = (u, v) => {
  const flow = u + 0.015 * hairBend(u, v);
  return (
    0.44 * Math.sin(TAU * (89 * flow + v * 2)) +
    0.25 * Math.sin(TAU * (53 * flow - v)) +
    0.23 * hairWear(u, v)
  );
};

function normalTile(size, field, strength) {
  const step = 1 / size;
  return image(size, size, (u, v) => {
    const x = (field(u + step, v) - field(u - step, v)) * strength;
    const y = (field(u, v + step) - field(u, v - step)) * strength;
    const k = 127.5 / Math.hypot(x, y, 1);
    return [127.5 - x * k, 127.5 + y * k, 127.5 + k];
  });
}
function grayTile(size, field) {
  return image(size, size, (u, v) => {
    const r = field(u, v);
    return [r, r, r];
  });
}

function ballAtlas() {
  const g = new IcosahedronGeometry(1, 0);
  const positions = g.getAttribute("position");
  const faces = [];
  for (let i = 0; i < positions.count; i += 3) {
    const center = new Vector3();
    for (let v = 0; v < 3; v++) {
      const point = new Vector3().fromBufferAttribute(positions, i + v).normalize();
      center.add(point);
      if (!faces.some((face) => face.dark && face.center.distanceToSquared(point) < 1e-7))
        faces.push({ center: point, dark: true });
    }
    faces.push({ center: center.normalize(), dark: false });
  }
  g.dispose();
  const scuffs = smoothNoise(35, 24, 32);
  const width = 1024,
    height = 512;
  const albedo = new Uint8Array(width * height * 4),
    roughness = new Uint8Array(albedo.length);
  const relief = new Uint8Array(albedo.length);
  for (let y = 0; y < height; y++) {
    const theta = (Math.PI * (y + 0.5)) / height,
      sinTheta = Math.sin(theta);
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width,
        v = (y + 0.5) / height;
      const px = -Math.cos(TAU * u) * sinTheta,
        py = Math.cos(theta),
        pz = Math.sin(TAU * u) * sinTheta;
      let first = -2,
        second = -2,
        dark = false;
      for (const face of faces) {
        const score = px * face.center.x + py * face.center.y + pz * face.center.z;
        if (score > first) {
          second = first;
          first = score;
          dark = face.dark;
        } else if (score > second) second = score;
      }
      const edge = first - second;
      const seam = 1 - curve((edge - 0.0015) / 0.009);
      const trim = (curve((edge - 0.015) / 0.006) - curve((edge - 0.029) / 0.005)) * (dark ? 0 : 1);
      const worn = scuffs(u, v) * sinTheta;
      const grain =
        0.5 + 0.5 * Math.cos(TAU * (px * 155 + py * 104)) * Math.cos(TAU * (pz * 161 - py * 113));
      const white = [230, 225, 209],
        ink = [24, 32, 42],
        pigment = [33, 91, 100];
      const base = dark ? ink : white;
      const i = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        albedo[i + c] = byte(
          (base[c] + trim * (pigment[c] - base[c])) * (1 - seam * 0.31) + worn * 10 + grain * 5,
        );
        roughness[i + c] = byte(191 + seam * 39 + 8 * worn + grain * 7 - trim * 18);
        relief[i + c] = byte(177 - 106 * seam + grain * 24 + worn * 8);
      }
      albedo[i + 3] = roughness[i + 3] = relief[i + 3] = 255;
    }
  }
  return [albedo, roughness, relief].map((data) => ({ data, width, height }));
}

for (const [name, pattern] of Object.entries(patterns))
  await save(
    "pitch-" + name,
    image(1024, 1024, (u, v) => pitch(u, v, pattern)),
    true,
  );
await save("turf-normal", normalTile(1024, fibres, 1.22), false, true);
await save(
  "turf-rough",
  grayTile(512, (u, v) => 214 + 39 * fibres(u, v)),
);
await save(
  "concrete-albedo",
  image(512, 512, (u, v) => {
    const { grit, cloud, seam, runoff, hole } = concrete(u, v);
    const brightness = grit * 12 + cloud * 15 - seam * 38 - 27 * runoff - 24 * hole;
    return [135 + brightness, 131 + brightness, 120 + brightness];
  }),
  true,
);
await save(
  "concrete-normal",
  normalTile(
    512,
    (u, v) => {
      const { grit, seam, hole } = concrete(u, v);
      return grit * 0.4 - seam * 0.65 - hole * 0.51;
    },
    0.9,
  ),
  false,
  true,
);
await save(
  "concrete-rough",
  grayTile(512, (u, v) => {
    const { cloud, seam, runoff, hole } = concrete(u, v);
    return 225 + cloud * 15 + seam * 15 + hole * 8 - runoff * 45;
  }),
);
await save("fabric-normal", normalTile(512, garment, 0.74), false, true);
await save(
  "fabric-rough",
  grayTile(512, (u, v) => 215 - 32 * garment(u, v)),
);
await save("skin-normal", normalTile(512, pores, 0.65), false, true);
await save("hair-normal", normalTile(512, hair, 0.77), false, true);
const [ballColor, ballRough, ballRelief] = ballAtlas();
await save("ball-albedo", ballColor, true);
await save("ball-rough", ballRough);
await save("ball-relief", ballRelief);
