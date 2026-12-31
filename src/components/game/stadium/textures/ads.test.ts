import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LED_ADVERTS } from "@/game/stadium-led";
import { adTexture } from "./ads";

type Mark = { kind: "rect" | "logo"; style: string; box: number[] };

const drawn: Mark[] = [];
const labels: string[] = [];
const logos: { onload?: () => void; width: number; height: number; src: string }[] = [];

beforeEach(() => {
  drawn.length = labels.length = logos.length = 0;
  vi.stubEnv("VITE_LOGO_DEV_API_KEY", "test");
  const context = {
    fillStyle: "",
    font: "",
    scale: () => undefined,
    beginPath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    fill: () => undefined,
    measureText: () => ({ width: 100 }),
    fillText: (label: string) => labels.push(label),
    fillRect: (...box: number[]) => drawn.push({ kind: "rect", style: context.fillStyle, box }),
    drawImage: (_: unknown, ...box: number[]) => drawn.push({ kind: "logo", style: "", box }),
  };
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
  vi.stubGlobal(
    "Image",
    class {
      width = 256;
      height = 256;
      src = "";
      constructor() {
        logos.push(this);
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("paints as many adverts as the boards slide through", () => {
  adTexture("#101010", "#202020");
  expect(labels).toHaveLength(LED_ADVERTS);
});

it("dims a logo together with its ground when it fills every board alone", () => {
  adTexture("#303030", "#404040", ["one.example", "two.example"], true);
  drawn.length = 0;
  logos[1]!.onload!();
  const [ground, logo, shade] = drawn;
  expect(drawn).toHaveLength(3);
  expect(ground).toMatchObject({ kind: "rect", style: "#ffffff" });
  expect(logo!.kind).toBe("logo");
  // Black at a third of its strength, over exactly what the logo repainted.
  expect(shade).toMatchObject({ kind: "rect", style: "#00000050" });
  expect(shade!.box).toEqual(ground!.box);
});

it("leaves the logos of a ribbon that shows them side by side as they were", () => {
  adTexture("#303030", "#404040", ["one.example"]);
  drawn.length = 0;
  logos[0]!.onload!();
  expect(drawn.map(({ kind }) => kind)).toEqual(["rect", "logo"]);
});
