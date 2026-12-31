import { describe, expect, it } from "vitest";
import { positionCodes } from "./position-codes";

/** Every screen of the career, as text: the save's own code is never what is read. */
const screens = import.meta.glob<string>(
  ["../pages/*.tsx", "../components/game/**/*.tsx", "../features/match/*.tsx"],
  { query: "?raw", import: "default", eager: true },
);

describe("position names", () => {
  it("speaks the reader's language", () => {
    expect(positionCodes("pt-BR").GK).toBe("GOL");
    expect(positionCodes("es").FW).toBe("DEL");
    expect(positionCodes("en").DF).toBe("DF");
  });

  it("no career screen prints the saved code", () => {
    const raw = Object.entries(screens)
      .filter(([, source]) =>
        /[>\s(]\{\w+\.pos\}|pos: \w+\.pos, age/.test(source.replace(/text\.pos/g, "")),
      )
      .map(([file]) => file);
    expect(raw).toEqual([]);
  });
});
