import type { CutsceneChoice } from "@/content/cutscene-types";
import { useT } from "@/i18n/context";
import { cutsceneMessages } from "@/i18n/cutscene-messages";

interface CutsceneDialogueProps {
  speaker?: string | undefined;
  fullText: string;
  visibleText: string;
  choices?: readonly CutsceneChoice[] | undefined;
  /** The language of the line and of its answers. */
  textLang?: string;
  selectedChoice: number | null;
  choiceLocked: boolean;
  onAdvance: () => void;
  onChoose: (index: number) => void;
}

export function CutsceneDialogue({
  speaker,
  fullText,
  visibleText,
  choices,
  textLang = "pt-BR",
  selectedChoice,
  choiceLocked,
  onAdvance,
  onChoose,
}: CutsceneDialogueProps) {
  const words = cutsceneMessages(useT().lang);
  return (
    <section className="cutscene-dialogue" aria-label={words.dialogue}>
      {speaker ? <p className="cutscene-speaker">{speaker}</p> : null}
      <button
        type="button"
        onClick={onAdvance}
        aria-label={visibleText.length < fullText.length ? words.whole : words.advance}
        lang={textLang}
        className="block w-full text-start text-base leading-relaxed text-white sm:text-lg"
      >
        {visibleText}
        {visibleText.length < fullText.length && (
          <span aria-hidden className="opacity-40">
            ▍
          </span>
        )}
      </button>
      <p lang={textLang} className="sr-only" aria-live="polite">
        {speaker ? `${speaker}: ` : ""}
        {fullText}
      </p>
      {choices && (
        <div className="cutscene-choices" role="group" aria-label={words.answer}>
          {choices.map((choice, index) => (
            <button
              key={index}
              type="button"
              onClick={() => onChoose(index)}
              disabled={choiceLocked}
              aria-pressed={selectedChoice === index}
              lang={textLang}
              className="cutscene-choice"
            >
              <span className="block font-semibold">{choice.label}</span>
              {choice.hint ? (
                <span className="mt-1 block text-xs text-white/75">{choice.hint}</span>
              ) : null}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
