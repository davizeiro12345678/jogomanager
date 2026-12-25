import { SectionCard } from "@/components/game/screen-parts";
import type { ContentState } from "@/components/ui/content-state";
import { useClubHeritage } from "@/hooks/useClubHeritage";
import { clubMessages } from "@/i18n/club-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

/** The club's own story, from the public catalogue. */
export function ClubHeritagePanel({
  clubId,
  className = "",
}: {
  clubId: string;
  className?: string;
}) {
  const { lang } = useT();
  const words = clubMessages(lang);
  const locale = featureMessageLanguage(lang);
  const { data, isPending, isError, refetch } = useClubHeritage(clubId);
  const known = data && (data.founded || data.city || data.stadium || data.description);
  const state: ContentState | undefined = isPending
    ? { kind: "loading", label: words.waiting }
    : isError
      ? {
          kind: "error",
          title: words.noFile,
          onRetry: () => void refetch(),
          retryLabel: words.retry,
        }
      : known
        ? undefined
        : { kind: "empty", title: words.noFile };
  const stadium = data?.stadium;
  return (
    <SectionCard title={words.identity} state={state} className={className}>
      {stadium?.photoUrl ? (
        <img
          src={stadium.photoUrl}
          alt={fillMessage(words.photo, { name: stadium.name })}
          className="mb-4 aspect-[16/7] w-full rounded-lg object-cover"
          loading="lazy"
          decoding="async"
        />
      ) : null}
      <dl className="file-facts sm:grid-cols-3">
        {[
          [words.founded, data?.founded],
          [words.city, data?.city ?? stadium?.city],
          [
            words.stadium,
            stadium?.capacity
              ? fillMessage(words.places, {
                  name: stadium.name,
                  n: stadium.capacity.toLocaleString(locale),
                })
              : stadium?.name,
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? words.unknown}</dd>
          </div>
        ))}
      </dl>
      {data?.description ? (
        // The catalogue keeps one text per club, in Portuguese.
        <p className="mt-4 max-w-prose text-sm leading-relaxed" lang="pt-BR">
          {data.description}
        </p>
      ) : null}
      <p className="file-note mt-4">
        {[
          data?.source ? fillMessage(words.source, { name: data.source }) : "",
          data?.updatedAt
            ? fillMessage(words.updated, {
                date: new Date(data.updatedAt).toLocaleDateString(locale),
              })
            : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </SectionCard>
  );
}

export function ClubHonoursPanel({
  clubId,
  className = "",
}: {
  clubId: string;
  className?: string;
}) {
  const words = clubMessages(useT().lang);
  const { data, isPending } = useClubHeritage(clubId);
  const honours = data?.honours.slice(0, 12) ?? [];
  return (
    <SectionCard
      title={words.honours}
      className={className}
      state={
        isPending
          ? { kind: "loading", label: words.waiting }
          : honours.length
            ? undefined
            : { kind: "empty", title: words.noHonours }
      }
    >
      <ul className="file-rows">
        {honours.map((honour) => (
          <li key={honour.id}>
            <span className="min-w-0 flex-1">
              <strong>{honour.competition}</strong>
              <small>{honour.seasons.slice(-4).join(", ")}</small>
            </span>
            <span className="file-note">
              {fillMessage(honour.titleCount === 1 ? words.titleOne : words.titles, {
                n: honour.titleCount,
              })}
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
