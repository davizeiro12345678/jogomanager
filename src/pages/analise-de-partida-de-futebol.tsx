import { GuideShell, Section } from "@/components/GuideShell";
import guide from "@/i18n/pages/guide-analise-de-partida-de-futebol";
import { GuideProse, GuideTable } from "@/i18n/guide-text";
import { usePageMessages } from "@/i18n/page-messages";
import { ANALISE_DE_PARTIDA_DE_FUTEBOL_PATH as PATH } from "@/lib/public-route-paths";

const SECTIONS = ["pergunta", "metricas", "diagnostico", "comparar", "rotina"] as const;

export function MatchAnalysisPage() {
  const words = usePageMessages(guide);
  return (
    <GuideShell words={words} path={PATH} readMinutes={8} level="intermediate" toc={SECTIONS}>
      <Section id="pergunta" title={words["pergunta.title"]}>
        <GuideProse words={words} of="pergunta" />
        <ol>
          <GuideProse words={words} of="pergunta.steps" as="li" />
        </ol>
        <GuideProse words={words} of="pergunta.after" />
      </Section>

      <Section id="metricas" title={words["metricas.title"]}>
        <GuideTable words={words} of="metrics" />
        <GuideProse words={words} of="metricas" />
      </Section>

      <Section id="diagnostico" title={words["diagnostico.title"]}>
        <GuideProse words={words} of="diagnostico" />
        <GuideTable words={words} of="diagnoses" />
        <GuideProse words={words} of="diagnostico.after" />
      </Section>

      <Section id="comparar" title={words["comparar.title"]}>
        <GuideProse words={words} of="comparar" />
        <ul>
          <GuideProse words={words} of="comparar.list" as="li" />
        </ul>
        <GuideProse words={words} of="comparar.after" />
      </Section>

      <Section id="rotina" title={words["rotina.title"]}>
        <GuideProse words={words} of="rotina" />
      </Section>
    </GuideShell>
  );
}
