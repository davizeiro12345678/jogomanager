import { useT } from "@/i18n/context";
import { cutsceneMessages } from "@/i18n/cutscene-messages";

type CutsceneLoadFallbackProps = {
  onIllustrated: () => void;
  onRetry: () => void;
};

export function CutsceneLoadFallback({ onIllustrated, onRetry }: CutsceneLoadFallbackProps) {
  const words = cutsceneMessages(useT().lang);
  return (
    <div className="cutscene-load-fallback" role="alert" aria-live="assertive">
      <strong>{words.failed}</strong>
      <span>{words.failedHint}</span>
      <div className="cutscene-load-fallback-actions">
        <button type="button" onClick={onIllustrated}>
          {words.illustrated}
        </button>
        <button type="button" onClick={onRetry}>
          {words.retry}
        </button>
      </div>
    </div>
  );
}
