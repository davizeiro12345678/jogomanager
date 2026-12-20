import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { useT } from "@/i18n/provider";

export function ConsentError() {
  const { lang } = useT();
  const copy = careerScreenMessages(lang);
  return (
    <main className="pitch-bg flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-card/85 p-6 text-center backdrop-blur-xl">
        <h1 className="font-display text-2xl">{copy.connectFailed}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{copy.connectFailedHint}</p>
        <a
          href="/"
          className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary underline"
        >
          {copy.backToGame}
        </a>
      </div>
    </main>
  );
}
