import { Volume2, VolumeX, Eye, EyeOff } from "lucide-react";

import { useT } from "@/i18n/context";
import { cutsceneMessages } from "@/i18n/cutscene-messages";

interface CutsceneSettingsProps {
  captions: boolean;
  pendingChoice: boolean;
  onToggleCaptions: () => void;
  narrate: boolean;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  ambientEnabled: boolean;
  onToggleAmbience: () => void;
  automatic: boolean;
  onToggleAutomatic: () => void;
  mode: "3d" | "2d";
  onToggleMode: () => void;
}

export function CutsceneSettings({
  captions,
  pendingChoice,
  onToggleCaptions,
  narrate,
  voiceEnabled,
  onToggleVoice,
  ambientEnabled,
  onToggleAmbience,
  automatic,
  onToggleAutomatic,
  mode,
  onToggleMode,
}: CutsceneSettingsProps) {
  const words = cutsceneMessages(useT().lang);
  return (
    <div
      id="cutscene-settings"
      className="cutscene-settings"
      role="group"
      aria-label={words.settings}
    >
      <button
        type="button"
        aria-pressed={captions}
        disabled={pendingChoice}
        onClick={onToggleCaptions}
        className="cutscene-control px-3 text-xs"
      >
        {captions ? <Eye size={17} /> : <EyeOff size={17} />}
        {captions ? words.hideCaptions : words.showCaptions}
      </button>
      {narrate && (
        <button
          type="button"
          aria-pressed={voiceEnabled}
          onClick={onToggleVoice}
          className="cutscene-control px-3 text-xs"
        >
          {voiceEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          {voiceEnabled ? words.voiceOff : words.voiceOn}
        </button>
      )}
      <button
        type="button"
        aria-pressed={ambientEnabled}
        onClick={onToggleAmbience}
        className="cutscene-control px-3 text-xs"
      >
        {ambientEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
        {words.ambience}
      </button>
      <button
        type="button"
        aria-pressed={automatic}
        onClick={onToggleAutomatic}
        className="cutscene-control px-3 text-xs"
      >
        {words.automatic}
      </button>
      <button type="button" onClick={onToggleMode} className="cutscene-control px-3 text-xs">
        {mode === "3d" ? words.see2d : words.see3d}
      </button>
    </div>
  );
}
