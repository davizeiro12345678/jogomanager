import { GuideShell, Section } from "@/components/GuideShell";
import guide from "@/i18n/pages/guide-glossario-do-futebol";
import { GuideProse } from "@/i18n/guide-text";
import { numbered } from "@/i18n/guide-words";
import { usePageMessages } from "@/i18n/page-messages";
import { GLOSSARIO_DO_FUTEBOL_PATH as PATH } from "@/lib/public-route-paths";

export function GlossaryPage() {
  const words = usePageMessages(guide);
  const meanings = numbered(words, "terms", "means");
  return (
    <GuideShell words={words} path={PATH} readMinutes={13} level="beginner">
      <dl className="article-grid">
        {numbered(words, "terms", "name").map((term, index) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{meanings[index]}</dd>
          </div>
        ))}
      </dl>
      <Section id="na-pratica" title={words["na-pratica.title"]}>
        <GuideProse words={words} of="na-pratica" />
        <ul>
          <GuideProse words={words} of="na-pratica.list" as="li" />
        </ul>
      </Section>
      <Section id="gestao" title={words["gestao.title"]}>
        <ul>
          <GuideProse words={words} of="gestao.list" as="li" />
        </ul>
        <GuideProse words={words} of="gestao.after" />
      </Section>
    </GuideShell>
  );
}
