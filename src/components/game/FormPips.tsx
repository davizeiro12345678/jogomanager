import { type FormLetter, RESULT_TONE, useResultWords } from "@/components/game/result-words";
import { toneClass } from "@/components/ui/hud-tone";
import { cn } from "@/lib/utils";

/** Latest results, oldest first: a letter to look at, the whole word to hear. */
export function FormPips({
  form,
  label,
  className,
}: {
  form: readonly FormLetter[];
  label: string;
  className?: string;
}) {
  const words = useResultWords();
  return (
    <ol className={cn("file-form", className)} aria-label={label}>
      {form.map((letter, index) => (
        <li key={index} className={cn("file-pip", toneClass[RESULT_TONE[letter]])}>
          <span aria-hidden="true">{words[letter][0]}</span>
          <span className="sr-only">{words[letter]}</span>
        </li>
      ))}
    </ol>
  );
}
