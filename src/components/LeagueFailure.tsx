import { Link } from "@tanstack/react-router";

import { usePageMessages } from "@/i18n/page-messages";
import { leagueMessages } from "@/i18n/pages/league";

function Notice({ title, hint, back }: { title: string; hint?: string; back: string }) {
  return (
    <main className="pitch-bg min-h-dvh px-4 py-16 text-center">
      <h1 className="font-display text-3xl">{title}</h1>
      {hint ? <p className="mt-3 text-muted-foreground">{hint}</p> : null}
      <Link to="/tabelas" className="mt-6 inline-block text-primary underline">
        {back}
      </Link>
    </main>
  );
}

export function LeagueNotFound() {
  const words = usePageMessages(leagueMessages);
  return <Notice title={words.unknownTitle} back={words.allTables} />;
}

export function LeagueUnavailable() {
  const words = usePageMessages(leagueMessages);
  return <Notice title={words.failedTitle} hint={words.failedHint} back={words.backToTables} />;
}
