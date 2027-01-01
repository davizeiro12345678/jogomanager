import { Link } from "@tanstack/react-router";
import { useId } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { GameShell } from "@/components/game/GameShell";
import { useKeptState } from "@/components/game/kept-state";
import {
  isRelegation,
  leadStory,
  newsAction,
  newsRounds,
  type NewsSubject,
  pressStories,
  type Story,
  SUBJECT,
} from "@/components/game/record/news-order";
import { SavedText } from "@/components/game/SavedText";
import { EmptyState, NoCareer, PrimaryLink } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { type Tone, toneClass } from "@/components/ui/hud-tone";
import { NativeSponsoredCard } from "@/features/ads/AdZones";
import type { NewsKind } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { newsRoomMessages } from "@/i18n/news-room-messages";
import { useT } from "@/i18n/provider";
import { recordMessages } from "@/i18n/record-messages";
import "@/components/game/career-file.css";
import "@/components/game/record-pages.css";

const TONE: Partial<Record<NewsKind, Tone>> = { lesao: "bad", cartao: "warn", premio: "good" };
const SUBJECTS: readonly NewsSubject[] = ["results", "market", "absences", "club"];
/** Rounds drawn at first, and added by each press. */
const PAGE = 3;

/** One headline, then the rounds, the latest first. */
export function NewsPage() {
  const { career, isLoading } = useCareer();
  const { lang } = useT();
  const words = newsRoomMessages(lang);
  const record = recordMessages(lang);
  const [wanted, setSubject] = useKeptState<NewsSubject | "all">("news", "all");
  const [shown, setShown] = useKeptState<number>("news-shown", PAGE);
  const headline = useId();
  if (!career) return <NoCareer loading={isLoading} />;

  const stories = pressStories(career.news);
  const lead = leadStory(stories, career);
  const rest = stories.filter((story) => story !== lead);
  const about = (wanted: NewsSubject) => rest.filter((story) => SUBJECT[story.kind] === wanted);
  // The subject kept from an earlier visit may have no story left.
  const subject = wanted !== "all" && !about(wanted).length ? "all" : wanted;
  const rounds = newsRounds(subject === "all" ? rest : about(subject), career);
  const when = ({ season, round }: { season: number; round: number }) =>
    season === career.season
      ? fillMessage(words.round, { n: round })
      : fillMessage(record.when, { season, round });
  const tag = (story: Story) => (
    <span
      className={`file-tag ${toneClass[isRelegation(story) ? "bad" : (TONE[story.kind] ?? "neutral")]}`}
    >
      {isRelegation(story) ? record.sistema : (record[story.kind] ?? record.sistema)}
    </span>
  );
  const action = lead && newsAction(lead, career);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{record.news}</h1>
          <p>
            {fillMessage(words.line, {
              season: career.season,
              round: career.round,
              n: stories.length,
            })}
          </p>
        </header>
        {lead ? (
          <article className="news-lead" aria-labelledby={headline}>
            <p className="file-note">
              {tag(lead)} {when(lead)}
            </p>
            <h2 id={headline}>
              <SavedText>{lead.title}</SavedText>
            </h2>
            <p>
              <SavedText>{lead.body}</SavedText>
            </p>
            {action ? <PrimaryLink to={action.to}>{words[action.does]}</PrimaryLink> : null}
          </article>
        ) : (
          <EmptyState
            title={record.noNews}
            hint={record.noNewsHint}
            action={<PrimaryLink to="/carreira">{record.playFirst}</PrimaryLink>}
          />
        )}
        {rest.length ? (
          <ChoiceGroup
            compact
            className="news-subjects"
            label={words.subject}
            value={subject}
            onChange={(next) => {
              setSubject(next);
              setShown(PAGE);
            }}
            options={[
              { value: "all" as const, title: `${words.all} (${rest.length})` },
              ...SUBJECTS.flatMap((value) => {
                const n = about(value).length;
                return n ? [{ value, title: `${words[value]} (${n})` }] : [];
              }),
            ]}
          />
        ) : null}
        {rounds.slice(0, shown).map((group, index) => (
          <section key={`${group.spell}-${group.season}-${group.round}`} className="news-round">
            <h2>{when(group)}</h2>
            <ul>
              {group.stories.map((story) => {
                const does = newsAction(story, career);
                return (
                  <li key={story.id}>
                    <div>
                      <h3>
                        <SavedText>{story.title}</SavedText>
                      </h3>
                      {tag(story)}
                    </div>
                    <p>
                      <SavedText>{story.body}</SavedText>
                    </p>
                    {does ? (
                      <Link to={does.to} className="file-card-link">
                        {words[does.does]}
                      </Link>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {/* One for the whole page, and never the last thing on it. */}
            {index === 0 && rounds.length > 1 ? (
              <NativeSponsoredCard context="news" placement="feed" className="mt-4" />
            ) : null}
          </section>
        ))}
        {rounds.length > shown ? (
          <Button
            type="button"
            variant="outline"
            className="mt-6"
            onClick={() => setShown(shown + PAGE)}
          >
            {words.older}
          </Button>
        ) : null}
      </div>
    </GameShell>
  );
}
