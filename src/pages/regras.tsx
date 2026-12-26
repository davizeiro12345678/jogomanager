import { GuideShell, Section } from "@/components/GuideShell";
import guide from "@/i18n/pages/guide-regras";
import { GuideProse } from "@/i18n/guide-text";
import { usePageMessages } from "@/i18n/page-messages";
import { REGRAS_PATH as PATH } from "@/lib/public-route-paths";

const SECTIONS = [
  "tempo",
  "impedimento",
  "faltas",
  "cartoes",
  "penaltis",
  "substituicoes",
  "limites",
] as const;

export function RulesPage() {
  const words = usePageMessages(guide);
  return (
    <GuideShell words={words} path={PATH} readMinutes={8} level="beginner" toc={SECTIONS}>
      {SECTIONS.map((id) => (
        <Section key={id} id={id} title={words[`${id}.title` as const]}>
          <GuideProse words={words} of={id} />
        </Section>
      ))}
    </GuideShell>
  );
}
