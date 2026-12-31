import { act, createRoot, extend } from "@react-three/fiber";
import { createElement } from "react";
import { PointLight } from "three";
import { expect, it } from "vitest";

import { RoomLights } from "./PrematchCeremony";

it("keeps the same number of lamps in every beat, so a cut builds no program", async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  extend({ PointLight });
  const canvas = Object.assign(new EventTarget(), { width: 1, height: 1, style: {} });
  const root = createRoot(canvas as unknown as HTMLCanvasElement);
  await root.configure({
    frameloop: "never",
    size: { width: 1, height: 1, top: 0, left: 0 },
    gl: {
      render: () => {},
      setPixelRatio: () => {},
      setSize: () => {},
      dispose: () => {},
      shadowMap: {},
      xr: { addEventListener: () => {}, removeEventListener: () => {} },
    } as never,
  });
  const lit: number[] = [];
  let lamps: unknown[] | undefined;
  for (const beat of [0, 5, 1, 2, 3, 4]) {
    await act(async () => root.render(createElement(RoomLights, { beat })));
    await act(async () => {});
    const store = root.render(createElement(RoomLights, { beat }));
    const found = store.getState().scene.children as PointLight[];
    // The very same objects move and dim; none enters or leaves at a cut.
    lamps ??= [...found];
    expect(found).toEqual(lamps);
    expect(found).toHaveLength(2);
    expect(found.every((lamp) => lamp.visible)).toBe(true);
    lit.push(found.filter((lamp) => lamp.intensity > 0).length);
  }
  expect(lit).toEqual([0, 1, 2, 2, 2, 2]);
  await act(async () => root.unmount());
});
