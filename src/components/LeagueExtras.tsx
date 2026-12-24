import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button-variants";
import { LEAGUE_LABELS } from "@/lib/league-labels";
import type { LeagueTable, StandingRow, TopPlayer } from "@/lib/real-football.functions";

/** Data-driven, league-specific sections; every sentence is derived from the real numbers. */

const decimal = (value: number) => value.toFixed(2).replace(".", ",");
const ppg = (s: StandingRow["home"]) => (s.played ? (s.win * 3 + s.draw) / s.played : 0);
const rowClass = "flex items-center gap-3 border-t border-border py-3";

export function LeagueSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="scroll-mt-6 font-display text-2xl leading-tight">
        {title}
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-4 [&>p]:max-w-2xl">{children}</div>
    </section>
  );
}

function PlayerList({
  title,
  id,
  players,
  metric,
}: {
  title: string;
  id: string;
  players: TopPlayer[];
  metric: "goals" | "assists";
}) {
  if (!players.length) return null;
  return (
    <LeagueSection id={id} title={title}>
      <ol className="grid gap-x-8 sm:grid-cols-2">
        {players.map((p, i) => (
          <li key={p.name + i} className={rowClass}>
            <span className="w-6 text-sm tabular-nums text-muted-foreground">{i + 1}</span>
            {p.photo && (
              <img
                src={p.photo}
                alt=""
                width={36}
                height={36}
                loading="lazy"
                className="size-9 rounded-full object-cover"
              />
            )}
            <span className="min-w-0 flex-1">
              <strong>{p.name}</strong>
              <span className="block text-sm text-muted-foreground">
                {[p.team, p.age && `${p.age} anos`, p.nationality].filter(Boolean).join(" · ")}
              </span>
            </span>
            <span className="text-right tabular-nums">
              <strong>
                {p[metric]} {metric === "goals" ? "gols" : "assistências"}
              </strong>
              <span className="block text-sm text-muted-foreground">{p.apps} jogos</span>
            </span>
          </li>
        ))}
      </ol>
    </LeagueSection>
  );
}

export function TopPlayers({ table }: { table: LeagueTable }) {
  const [top] = table.scorers;
  const [server] = table.assisters;
  return (
    <>
      {top && (
        <p className="max-w-2xl">
          O artilheiro é <strong>{top.name}</strong> ({top.team}), com {top.goals} gols em{" "}
          {top.apps} jogos
          {top.apps ? `, média de ${decimal(top.goals / top.apps)} por partida` : ""}
          {top.goals && top.minutes
            ? ` e um gol a cada ${Math.round(top.minutes / top.goals)} minutos`
            : ""}
          .
          {server &&
            ` Quem mais dá passes para gol é ${server.name} (${server.team}), com ${server.assists} assistências.`}
        </p>
      )}
      <PlayerList title="Artilharia" id="artilharia" players={table.scorers} metric="goals" />
      <PlayerList
        title="Líderes de assistências"
        id="assistencias"
        players={table.assisters}
        metric="assists"
      />
    </>
  );
}

export function Prospects({ table }: { table: LeagueTable }) {
  const seen = new Set<string>();
  const young = [...table.scorers, ...table.assisters]
    .filter((p) => p.age !== null && p.age <= 23)
    .filter((p) => (seen.has(p.name) ? false : (seen.add(p.name), true)))
    .slice(0, 6);
  if (!young.length) return null;
  return (
    <LeagueSection id="promessas" title="Promessas para contratar no modo carreira">
      <p>
        Jogadores de até 23 anos que já aparecem entre os melhores da temporada. No jogo, atletas
        jovens evoluem com treino e minutos em campo. Contratar cedo costuma custar menos do que
        esperar o preço subir.
      </p>
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {young.map((p) => (
          <li key={p.name} className="border-t border-border py-3">
            <strong>{p.name}</strong>
            <span className="block text-sm text-muted-foreground">
              {p.age} anos · {p.team}
            </span>
            <span className="block text-sm tabular-nums text-muted-foreground">
              Gols: {p.goals} · Assistências: {p.assists}
              {p.rating ? ` · Nota: ${decimal(p.rating)}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </LeagueSection>
  );
}

function VenueList({ title, rows }: { title: string; rows: StandingRow[] }) {
  return (
    <div>
      <h3 className="font-sans text-base font-semibold tracking-normal">{title}</h3>
      <ul className="mt-2">
        {rows.map((r) => (
          <li key={r.team.id} className="border-t border-border py-3">
            {r.team.name}
            <span className="block text-sm tabular-nums text-muted-foreground">
              Pontos por jogo em casa: {decimal(ppg(r.home))} · fora: {decimal(ppg(r.away))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HomeAway({ rows }: { rows: StandingRow[] }) {
  if (rows.length < 6) return null;
  const byVenue = [...rows].sort((a, b) => ppg(b.home) - ppg(b.away) - (ppg(a.home) - ppg(a.away)));
  return (
    <LeagueSection id="casa-fora" title="Casa x fora: quem depende do mando">
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
        <VenueList title="Fortes só em casa" rows={byVenue.slice(0, 3)} />
        <VenueList title="Rendem bem fora" rows={byVenue.slice(-3).reverse()} />
      </div>
      <p>
        No jogo, contra um time que depende da própria torcida, feche o meio-campo quando a partida
        for na casa dele e pressione no campo de ataque quando ele visitar o seu estádio.
      </p>
    </LeagueSection>
  );
}

// The data source describes the places in English: "Promotion - Champions League (Group Stage: )".
const ZONE_WORDS: readonly (readonly [RegExp, string])[] = [
  [/^Promotion - /i, "Vaga: "],
  [/^Promotion\b/i, "Acesso"],
  [/^Relegation - /i, "Rebaixamento: "],
  [/\(Relegation\)/i, "(repescagem contra o rebaixamento)"],
  [/^Relegation\b/i, "Rebaixamento"],
  [/Group Stage/i, "fase de grupos"],
  [/League (?:Phase|Stage)/i, "fase de liga"],
  [/Qualification|Qualifying(?: Round)?/i, "fase preliminar"],
  [/Play[ -]?Offs?/i, "mata-mata"],
  [/\s*\(Promotion\)/i, ""],
  [/\s*:\s*\)/, ")"],
];
const zoneName = (description: string) =>
  ZONE_WORDS.reduce((text, [word, translation]) => text.replace(word, translation), description);

export function Zones({ rows }: { rows: StandingRow[] }) {
  const zones = new Map<string, string[]>();
  for (const r of rows)
    if (r.description) zones.set(r.description, [...(zones.get(r.description) ?? []), r.team.name]);
  if (!zones.size) return null;
  return (
    <LeagueSection id="zonas" title="O que está em jogo">
      <dl>
        {[...zones].map(([description, teams]) => (
          <div key={description} className="border-t border-border py-3">
            <dt className="font-semibold">{zoneName(description)}</dt>
            <dd className="mt-1 text-muted-foreground">{teams.join(", ")}</dd>
          </div>
        ))}
      </dl>
    </LeagueSection>
  );
}

// Reasons as the data source writes them; one that is not here is shown as it came.
const ABSENCES: Record<string, string> = {
  "achilles tendon injury": "Lesão no tendão de Aquiles",
  "ankle injury": "Lesão no tornozelo",
  "back injury": "Lesão nas costas",
  "broken leg": "Fratura na perna",
  "calf injury": "Lesão na panturrilha",
  "coach's decision": "Decisão do técnico",
  concussion: "Concussão",
  "foot injury": "Lesão no pé",
  "groin injury": "Lesão na virilha",
  hamstring: "Lesão na coxa",
  "hamstring injury": "Lesão na coxa",
  "hip injury": "Lesão no quadril",
  illness: "Doença",
  inactive: "Fora da lista",
  injury: "Lesão",
  "knee injury": "Lesão no joelho",
  knock: "Pancada",
  "missing fixture": "Fora do jogo",
  "muscle injury": "Lesão muscular",
  questionable: "Dúvida",
  "red card": "Cartão vermelho",
  "shoulder injury": "Lesão no ombro",
  suspended: "Suspenso",
  "thigh injury": "Lesão na coxa",
  "yellow cards": "Suspenso por cartões amarelos",
};

export function Injuries({ injuries }: { injuries: LeagueTable["injuries"] }) {
  if (!injuries.length) return null;
  return (
    <LeagueSection id="desfalques" title="Desfalques recentes">
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {injuries.map(({ player, team, reason, type }) => (
          <li key={`${team}-${player}`} className="border-t border-border py-3">
            <strong>{player}</strong>
            <span className="block text-sm text-muted-foreground">
              {[team, ABSENCES[(reason || type).toLowerCase()] ?? (reason || type)]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </li>
        ))}
      </ul>
    </LeagueSection>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <LeagueSection id="faq" title="Perguntas frequentes">
      <dl className="max-w-2xl">
        {items.map((f) => (
          <div key={f.q} className="border-t border-border py-3">
            <dt className="font-semibold">{f.q}</dt>
            <dd className="mt-1 text-muted-foreground">{f.a}</dd>
          </div>
        ))}
      </dl>
    </LeagueSection>
  );
}

/** From a tablet up; on a phone the same step is in the bar at the foot of the screen. */
export function MidCta({ team }: { team?: string | undefined }) {
  return (
    <aside className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 max-sm:hidden">
      <div>
        <p className="font-display text-lg">
          {team ? `Consegue fazer melhor que o ${team}?` : "Monte seu time nesta liga."}
        </p>
        <p className="text-sm text-muted-foreground">
          Grátis, direto no navegador, com elencos reais.
        </p>
      </div>
      <Link to="/new" className={buttonVariants({ variant: "outline" })}>
        Assumir um clube
      </Link>
    </aside>
  );
}

/** The league pages, with the country beside each name. */
export function LeagueLinks({ except, prefix = "" }: { except?: string; prefix?: string }) {
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(LEAGUE_LABELS)
        .filter(([slug]) => slug !== except)
        .map(([slug, league]) => (
          <li key={slug} className="border-t border-border">
            <Link
              to="/tabelas/$slug"
              params={{ slug }}
              className="flex min-h-12 items-center justify-between gap-3 py-2 font-medium text-primary underline-offset-4 hover:underline"
            >
              <span>
                {prefix}
                {league.name}
              </span>
              <span className="text-sm font-normal text-muted-foreground">{league.country}</span>
            </Link>
          </li>
        ))}
    </ul>
  );
}

export function OtherLeagues({ current }: { current: string }) {
  return (
    <nav aria-labelledby="outras-tabelas">
      <h2 id="outras-tabelas" className="mb-4 font-display text-2xl leading-tight">
        Outras tabelas
      </h2>
      <LeagueLinks except={current} prefix="Tabela " />
    </nav>
  );
}
