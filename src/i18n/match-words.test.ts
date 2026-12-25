import { expect, it } from "vitest";

import { activityMessages } from "./activity-messages";
import { boardMessages } from "./board-messages";
import { broadcastMessages } from "./broadcast-messages";
import { chatPanelMessages } from "./chat-panel-messages";
import { cloudPromptMessages } from "./cloud-prompt-messages";
import { cutsceneMessages } from "./cutscene-messages";
import { firstStepsMessages } from "./first-steps-messages";
import { graphicsPresetMessages } from "./graphics-preset-messages";
import { lineupBlockedMessages } from "./lineup-blocked-messages";
import type { Lang } from "./locale-catalog";
import { matchDrawerMessages } from "./match-drawer-messages";
import { matchPanelMessages } from "./match-panel-messages";
import { matchReportMessages } from "./match-report-messages";
import { matchScreenMessages } from "./match-screen-messages";
import { passkeySettingsMessages } from "./passkey-settings-messages";
import { replayMessages } from "./replay-messages";
import { rootFailureMessages } from "./root-failure-messages";
import { sceneGalleryMessages } from "./scene-gallery-messages";
import { studioLookMessages } from "./studio-look-messages";
import { tutorialMessages } from "./tutorial-messages";

const FEATURES: Record<string, (lang: Lang) => object> = {
  activity: activityMessages,
  board: boardMessages,
  broadcast: broadcastMessages,
  chat: chatPanelMessages,
  cloud: cloudPromptMessages,
  cutscene: cutsceneMessages,
  firstSteps: firstStepsMessages,
  graphics: graphicsPresetMessages,
  drawer: matchDrawerMessages,
  panel: matchPanelMessages,
  report: matchReportMessages,
  blocked: lineupBlockedMessages,
  match: matchScreenMessages,
  passkeySettings: passkeySettingsMessages,
  replay: replayMessages,
  failure: rootFailureMessages,
  sceneGallery: sceneGalleryMessages,
  studio: studioLookMessages,
  tutorial: tutorialMessages,
};
const values = (message: string) => [...message.matchAll(/\{\w+\}/g)].map(String).sort();

it.each(Object.entries(FEATURES))("keeps the values of every %s message", (_, read) => {
  const pt = Object.entries(read("pt-BR")) as [string, string][];
  for (const lang of ["en", "es"] as const) {
    const other = read(lang) as Record<string, string>;
    expect(Object.keys(other).sort()).toEqual(pt.map(([key]) => key).sort());
    for (const [key, message] of pt) {
      expect(other[key]?.trim(), `${lang} ${key}`).toBeTruthy();
      expect(values(other[key]!), `${lang} ${key}`).toEqual(values(message));
    }
  }
});
