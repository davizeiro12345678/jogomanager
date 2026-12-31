import { Link } from "@tanstack/react-router";

import { GuideShell, Section } from "@/components/GuideShell";
import { buttonVariants } from "@/components/ui/button-variants";
import guide from "@/i18n/pages/guide-modo-carreira-de-jogador";
import { GuideProse } from "@/i18n/guide-text";
import { numbered } from "@/i18n/guide-words";
import { usePageMessages } from "@/i18n/page-messages";
import { MODO_CARREIRA_DE_JOGADOR_PATH as PATH } from "@/lib/public-route-paths";

const SECTIONS = ["modo", "criar", "origem", "semana", "temporadas", "arquivo"] as const;

export function PlayerCareerGuide() {
  const words = usePageMessages(guide);
  const profile = numbered(words, "criar.cards", "text");
  const actions = (
    <div className="article-actions">
      <Link to="/carreiras" className={buttonVariants({ size: "lg" })}>
        {words.careers}
      </Link>
      <Link to="/jogador" className={buttonVariants({ size: "lg", variant: "outline" })}>
        {words.athletes}
      </Link>
    </div>
  );

  return (
    <GuideShell
      words={words}
      path={PATH}
      readMinutes={8}
      level="beginner"
      toc={SECTIONS}
      actions={actions}
    >
      {SECTIONS.map((id) => (
        <Section key={id} id={id} title={words[`${id}.title`]}>
          <GuideProse words={words} of={id} />
          {id === "criar" && (
            <>
              <div className="article-grid">
                {numbered(words, "criar.cards", "title").map((title, index) => (
                  <div key={title}>
                    <h3>{title}</h3>
                    <p>{profile[index]}</p>
                  </div>
                ))}
              </div>
              <GuideProse words={words} of="criar.after" />
            </>
          )}
        </Section>
      ))}
    </GuideShell>
  );
}
