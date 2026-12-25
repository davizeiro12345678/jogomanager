import { getRouteApi, Link } from "@tanstack/react-router";

import {
  Faq,
  HomeAway,
  Injuries,
  LeagueSection,
  MidCta,
  OtherLeagues,
  Prospects,
  TopPlayers,
  Zones,
} from "@/components/LeagueExtras";
import { PublicLinks } from "@/components/PublicLinks";
import { StickyPlayCta } from "@/components/StickyPlayCta";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/content-state";
import { leagueFaq } from "@/lib/league-faq";
import type { LeagueTable, StandingRow } from "@/lib/real-football.functions";

const Route = getRouteApi("/tabelas/$slug");

// The page is in Portuguese for everybody, whatever the language of the game.
const HEADING = "Classificação";
const PLAY = "Comandar um clube desta liga";

function best(rows: StandingRow[], score: (r: StandingRow) => number) {
  return [...rows].sort((a, b) => score(b) - score(a))[0];
}

const ppg = (s: StandingRow["home"]) => (s.played ? (s.win * 3 + s.draw) / s.played : 0);

const formPts = (f: string | null) =>
  (f ?? "").split("").reduce((n, c) => n + (c === "W" ? 3 : c === "D" ? 1 : 0), 0);

const record = ({ win, draw, lose }: StandingRow["home"]) => `${win} V, ${draw} E, ${lose} D`;

function Insights({ rows, group }: { rows: StandingRow[]; group: string }) {
  if (rows.length < 4) return null;
  const leader = rows[0]!;
  const second = rows[1]!;
  const attack = best(rows, (r) => r.all.goals.for)!;
  const defense = best(rows, (r) => -r.all.goals.against)!;
  const home = best(rows, (r) => ppg(r.home))!;
  const away = best(rows, (r) => ppg(r.away))!;
  const hot = best(rows, (r) => formPts(r.form))!;
  const gap = leader.points - second.points;
  const totalGoals = rows.reduce((n, r) => n + r.all.goals.for, 0);
  const totalPlayed = rows.reduce((n, r) => n + r.all.played, 0) / 2;
  const facts = [
    ["Melhor ataque", attack, `${attack.all.goals.for} gols marcados`],
    ["Melhor defesa", defense, `${defense.all.goals.against} gols sofridos`],
    ["Mais forte em casa", home, record(home.home)],
    ["Melhor visitante", away, record(away.away)],
  ] as const;
  return (
    <LeagueSection id="analise" title="Análise da temporada">
      <p>
        <strong>{leader.team.name}</strong> lidera{group} com {leader.points} pontos em{" "}
        {leader.all.played} jogos,{" "}
        {gap === 0
          ? `empatado em pontos com ${second.team.name}`
          : `${gap} ${gap === 1 ? "ponto" : "pontos"} à frente de ${second.team.name}`}
        .
        {totalPlayed > 0 &&
          ` A média é de ${(totalGoals / totalPlayed).toFixed(2).replace(".", ",")} gols por partida.`}
      </p>
      <dl className="grid gap-x-8 sm:grid-cols-2">
        {facts.map(([name, row, detail]) => (
          <div key={name} className="border-t border-border py-3">
            <dt className="text-sm text-muted-foreground">{name}</dt>
            <dd>
              <strong>{row.team.name}</strong>
              <span className="block text-sm tabular-nums text-muted-foreground">{detail}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p>
        Quem está em melhor fase nas últimas cinco rodadas é <strong>{hot.team.name}</strong>:{" "}
        {formPts(hot.form)} de 15 pontos possíveis. No jogo, um time em boa fase costuma ter moral
        alta. Vale reforçar o meio-campo para manter a sequência.
      </p>
      <h3 className="mt-2 font-display text-xl">Que clube escolher na sua carreira?</h3>
      <p>
        Quer cobrança por título desde a primeira rodada? Assuma {leader.team.name}. Prefere um
        desafio de reconstrução? Clubes da metade de baixo da tabela, como{" "}
        {rows[rows.length - 3]?.team.name}, pedem boas contratações e paciência da diretoria.
      </p>
    </LeagueSection>
  );
}

const COLUMNS: readonly (readonly [string, string, (row: StandingRow) => number])[] = [
  ["P", "Pontos", (r) => r.points],
  ["J", "Jogos", (r) => r.all.played],
  ["V", "Vitórias", (r) => r.all.win],
  ["E", "Empates", (r) => r.all.draw],
  ["D", "Derrotas", (r) => r.all.lose],
  ["GP", "Gols marcados", (r) => r.all.goals.for],
  ["GC", "Gols sofridos", (r) => r.all.goals.against],
  ["SG", "Saldo de gols", (r) => r.goalsDiff],
];
const RESULTS: Record<string, readonly [string, string]> = {
  W: ["V", "vitória"],
  D: ["E", "empate"],
  L: ["D", "derrota"],
};

// Position and club stay in view while the numbers scroll under them, so every
// cell paints its own background and its own line (collapsed borders scroll away).
const cell = "border-t border-border p-3";
const head = "p-3 font-sans text-sm font-medium normal-case tracking-normal text-muted-foreground";
const rankColumn = "sticky left-0 z-10 w-12 min-w-12 bg-card text-left";
const clubColumn =
  "sticky left-12 z-10 min-w-40 bg-card text-left max-sm:max-w-40 max-sm:border-r max-sm:border-border";

function Table({ rows, group }: { rows: StandingRow[]; group: string }) {
  const label = group ? `${HEADING}: ${group}` : HEADING;
  return (
    <div>
      {group ? <h2 className="mb-3 font-display text-2xl">{group}</h2> : null}
      {/* `relative` keeps the hidden words of the cells inside this box; without it
          they would widen the whole page on a phone. */}
      <div
        tabIndex={0}
        role="region"
        aria-label={label}
        className="relative overflow-x-auto rounded-xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              <th scope="col" className={`${head} ${rankColumn}`}>
                <abbr title="Posição" className="no-underline">
                  #
                </abbr>
              </th>
              <th scope="col" className={`${head} ${clubColumn}`}>
                Clube
              </th>
              {COLUMNS.map(([short, name]) => (
                <th key={short} scope="col" className={`${head} text-right`}>
                  <abbr title={name} className="no-underline">
                    {short}
                  </abbr>
                </th>
              ))}
              <th scope="col" className={`${head} text-left`}>
                Forma
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.team.id}>
                <td className={`${cell} ${rankColumn}`}>{r.rank}</td>
                <th
                  scope="row"
                  className={`${cell} ${clubColumn} font-sans font-medium normal-case tracking-normal text-foreground`}
                >
                  <span className="flex items-center gap-2">
                    <img
                      src={r.team.logo}
                      alt=""
                      width={20}
                      height={20}
                      loading="lazy"
                      className="size-5 shrink-0 object-contain"
                    />
                    {r.team.name}
                  </span>
                </th>
                {COLUMNS.map(([short, , value], at) => (
                  <td key={short} className={`${cell} text-right ${at === 0 ? "font-bold" : ""}`}>
                    {value(r)}
                  </td>
                ))}
                <td className={`${cell} whitespace-nowrap`}>
                  {(r.form ?? "").split("").map((result, at) => {
                    const [letter, name] = RESULTS[result] ?? [result, result];
                    return (
                      <span key={at} className="inline-block w-4 text-center">
                        <span aria-hidden="true">{letter}</span>
                        <span className="sr-only">{name} </span>
                      </span>
                    );
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LeaguePage() {
  const { table, label } = Route.useLoaderData() as {
    table: LeagueTable | null;
    label: { name: string; country: string };
  };
  const { slug } = Route.useParams();
  const groups = table?.groups.filter((group) => group.length > 0) ?? [];
  const rows = groups[0] ?? [];
  // A split league (MLS, Argentina) has one table per group.
  const groupName = (at: number) => (groups.length > 1 ? `Grupo ${at + 1}` : "");
  const anchors = table
    ? (
        [
          ["analise", "Análise", rows.length >= 4],
          ["artilharia", "Artilharia", table.scorers.length > 0],
          [
            "promessas",
            "Promessas",
            [...table.scorers, ...table.assisters].some((p) => p.age !== null && p.age <= 23),
          ],
          ["casa-fora", "Casa x fora", rows.length >= 6],
          ["desfalques", "Desfalques", table.injuries.length > 0],
          ["faq", "Perguntas", true],
        ] as const
      ).filter(([, , shown]) => shown)
    : [];
  return (
    <>
      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-12 px-4 py-6 sm:px-6 sm:py-12">
        <article className="grid grid-cols-1 gap-12">
          <div>
            <h1 className="font-display text-3xl leading-tight sm:text-4xl">
              {HEADING} · {label.name}
              {table ? ` ${table.season}` : ""}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {label.country}
              {table
                ? ` · Atualizado em ${new Date(table.updatedAt).toLocaleDateString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}`
                : ""}
            </p>
            {anchors.length > 0 && (
              <nav aria-label="Nesta página" className="mt-2 flex flex-wrap gap-x-6 text-sm">
                {anchors.map(([id, name]) => (
                  <a
                    key={id}
                    href={`#${id}`}
                    className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline"
                  >
                    {name}
                  </a>
                ))}
              </nav>
            )}
            {rows.length === 0 ? (
              <EmptyState
                className="mt-6 rounded-xl border border-border bg-card"
                title="A classificação ainda não chegou"
                hint="Os dados desta liga estão sendo atualizados. Volte daqui a algumas horas."
                action={
                  <Link to="/tabelas" className={buttonVariants({ variant: "outline" })}>
                    Ver todas as tabelas
                  </Link>
                }
              />
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-8">
                {groups.map((group, at) => (
                  <Table key={at} rows={group} group={groupName(at)} />
                ))}
                <div className="grid gap-1 text-sm text-muted-foreground">
                  <p className="sm:hidden">Deslize a tabela para o lado para ver mais números.</p>
                  <p>
                    {COLUMNS.map(([short, name]) => `${short}: ${name.toLowerCase()}`).join(" · ")}{" "}
                    · Forma: últimos cinco jogos
                  </p>
                </div>
              </div>
            )}
          </div>
          {table && (
            <>
              <Insights rows={rows} group={groups.length > 1 ? " o grupo 1" : ""} />
              <MidCta team={rows[0]?.team.name} />
              <TopPlayers table={table} />
              <Prospects table={table} />
              <HomeAway rows={rows} />
              <Zones rows={rows} />
              <Injuries injuries={table.injuries} />
              <Faq items={leagueFaq(table, label.name)} />
            </>
          )}
          <div className="flex flex-wrap gap-3">
            <Link to="/new" className={buttonVariants({ size: "lg", className: "max-sm:hidden" })}>
              {PLAY}
            </Link>
            <Link
              to="/guia-de-scouting"
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              Guia de scouting
            </Link>
          </div>
        </article>
        <OtherLeagues current={slug} />
        <PublicLinks />
      </main>
      <StickyPlayCta label={PLAY} />
    </>
  );
}
