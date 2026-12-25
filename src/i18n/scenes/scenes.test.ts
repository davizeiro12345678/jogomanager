import { describe, expect, it } from "vitest";

import { loadSceneScript } from "@/components/game/cinematic/scene-script";
import { SCENE_LIST, SPEAKER_LABEL, type CutsceneLine } from "@/content/cutscenes";
import { interviewContexts, interviewScene } from "@/game/career-interviews";
import { initCareer } from "@/game/career";
import { withCareerWorld } from "@/game/career-world";
import en from "./en";
import es from "./es";

/** Every text a scene shows, by its id. */
const authored = new Map<string, string>();
const read = (line: CutsceneLine) => {
  authored.set(line.id!, line.text);
  for (const choice of line.choices ?? []) {
    authored.set(choice.id!, choice.label);
    if (choice.hint) authored.set(`${choice.id}.hint`, choice.hint);
    choice.response.forEach(read);
  }
};
for (const [who, label] of Object.entries(SPEAKER_LABEL)) if (label) authored.set(`@${who}`, label);
for (const scene of SCENE_LIST) {
  authored.set(`#${scene.id}`, scene.title);
  scene.lines.forEach(read);
}

/** Every wording an interview can take: by subject, with a player or not, by tactics. */
const career = withCareerWorld(initCareer("bra", "fla", "Marina Duarte"));
const interviews = new Set<string>();
const hear = (line: CutsceneLine) => {
  interviews.add(line.words!.id);
  for (const choice of line.choices ?? []) {
    interviews.add(choice.words!.id).add(`${choice.words!.id}.hint`);
    choice.response.forEach(hear);
  }
};
for (const mentality of [0, 2, 4] as const)
  for (const { type } of interviewContexts(career))
    for (const player of [{}, { playerId: career.lineup[0]! }]) {
      const state = { ...career, tactics: { ...career.tactics, mentality } };
      const scene = interviewScene(state, { type, available: true, reason: "", ...player });
      interviews.add(`#${scene.id}`);
      scene.lines.forEach(hear);
    }

describe.each([
  ["en", en],
  ["es", es],
] as const)("the scenes in %s", (lang, words) => {
  it("have every line and no line that was removed", () => {
    expect(Object.keys(words).sort()).toEqual([...authored.keys(), ...interviews].sort());
    expect(Object.values(words).filter((text) => !text.trim())).toEqual([]);
  });

  it("keep about the length of the original, so a line keeps its time on screen", () => {
    const far = [...authored].filter(
      ([id, text]) => text.length > 30 && Math.abs(words[id]!.length / text.length - 1) > 0.5,
    );
    expect(far.map(([id]) => id)).toEqual([]);
  });

  it("are what a player of that language reads", async () => {
    const script = await loadSceneScript(lang);
    expect(script.say("#derby-week", "Semana de clássico")).toBe(words["#derby-week"]);
    const [open] = interviewScene(career, { type: "routine", available: true, reason: "" }).lines;
    expect(script.say(open!.words, open!.text)).toMatch(/1.+1/);
    expect(script.say(undefined, "Outra cena")).toBe("Outra cena");
  });
});

it("fills every value of an interview", () => {
  const known = Object.keys(
    interviewScene(career, { type: "routine", available: true, reason: "" }).lines[0]!.words!
      .values!,
  );
  for (const words of [en, es])
    for (const id of interviews)
      for (const [, value] of words[id]!.matchAll(/\{(\w+)\}/g)) expect(known, id).toContain(value);
});

it("plays the original in Portuguese", async () => {
  expect((await loadSceneScript("pt-PT")).say("#derby-week", "Semana de clássico")).toBe(
    "Semana de clássico",
  );
});
