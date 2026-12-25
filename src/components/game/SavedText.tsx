import { useSavedText } from "@/hooks/useSavedText";
import { useT } from "@/i18n/context";
import { commaMoney } from "@/i18n/saved-text";

/** A sentence the game wrote in Portuguese, in the language of the player. */
export function SavedText({ children }: { children: string }) {
  const portuguese = useT().lang.startsWith("pt");
  const read = useSavedText();
  // The sentence keeps its place while the words arrive, without showing Portuguese
  // first. It still names the link or the heading it is in.
  if (!read)
    return (
      <span lang="pt-BR" className="opacity-0">
        {children}
      </span>
    );
  if (portuguese) return commaMoney(children);
  return read(children) ?? <span lang="pt-BR">{children}</span>;
}
