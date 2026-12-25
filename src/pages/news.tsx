import { useState } from "react";

import { GameShell } from "@/components/game/GameShell";
import { EmptyState, NoCareer, PrimaryLink } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { type Tone, toneClass } from "@/components/ui/hud-tone";
import { NativeSponsoredCard } from "@/features/ads/AdZones";
import type { NewsKind } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { recordMessages } from "@/i18n/record-messages";
import "@/components/game/career-file.css";
import "@/components/game/record-pages.css";

const TONE: Partial<Record<NewsKind, Tone>> = { lesao: "bad", cartao: "warn", premio: "good" };
const PAGE = 12;

/** The news is written by the game in Portuguese and saved that way. */
export function NewsPage() {
  const { career, isLoading } = useCareer();
  const { lang } = useT();
  const words = recordMessages(lang);
  const [shown, setShown] = useState(PAGE);
  if (!career) return <NoCareer loading={isLoading} />;

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{words.news}</h1>
          <p>{words.newsHint}</p>
        </header>
        {career.news.length ? (
          <ul className="news-list">
            {career.news.slice(0, shown).map((n, index) => (
              <li key={n.id}>
                {index > 0 && index % 4 === 0 ? (
                  <NativeSponsoredCard context="news" placement="feed" className="mb-4" />
                ) : null}
                <article>
                  <p className="file-note">
                    <span className={`file-tag ${toneClass[TONE[n.kind] ?? "neutral"]}`}>
                      {words[n.kind] ?? words.sistema}
                    </span>{" "}
                    {fillMessage(words.when, { season: n.season, round: n.round })}
                  </p>
                  <h2 lang="pt-BR">{n.title}</h2>
                  <p lang="pt-BR">{n.body}</p>
                </article>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={words.noNews}
            hint={words.noNewsHint}
            action={<PrimaryLink to="/carreira">{words.playFirst}</PrimaryLink>}
          />
        )}
        {career.news.length > shown ? (
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => setShown(shown + PAGE)}
          >
            {words.more}
          </Button>
        ) : null}
      </div>
    </GameShell>
  );
}
