import { describe, expect, it } from "vitest";

import { PRESS_TOPICS, pressMessages } from "@/i18n/press-messages";
import { initCareer } from "@/game/career";
import { EFFECTS, pressDeck } from "./press-deck";

describe("the press conference keeps its rules in every language", () => {
  it.each(["pt-BR", "en", "es"] as const)("%s has three answers for each question", (lang) => {
    const words = pressMessages(lang);
    expect(words.tones.split("|")).toHaveLength(3);
    expect(words.outlets.split("|")).toHaveLength(3);
    for (const topic of PRESS_TOPICS) expect(words[topic].split("|"), topic).toHaveLength(3);
  });

  it("moves the same amounts it always did", () => {
    const sum = (key: "morale" | "approval" | "fanApproval" | "pressure") =>
      Object.values(EFFECTS)
        .flat()
        .reduce((total, effect) => total + (effect[key] ?? 0), 0);
    expect(Object.keys(EFFECTS)).toEqual([...PRESS_TOPICS]);
    expect(EFFECTS.rival[2]).toEqual({ fanApproval: 7, pressure: 8, morale: 2 });
    expect([sum("morale"), sum("approval"), sum("fanApproval"), sum("pressure")]).toEqual([
      28, 10, 33, 26,
    ]);
  });
});

it("does not judge the place in the table before the first match", () => {
  const career = initCareer("bra", "fla", "Ana");
  const asked = pressDeck(career, pressMessages("pt-BR")).find((q) => q.id === "objetivo")!;
  expect(asked.text).toBe(
    `A diretoria quer o time em ${career.objective}º ou melhor. Dá para cumprir?`,
  );
});
