import { Link } from "@tanstack/react-router";

import { LeagueLinks } from "@/components/LeagueExtras";
import { PublicLinks } from "@/components/PublicLinks";
import { StickyPlayCta } from "@/components/StickyPlayCta";
import { buttonVariants } from "@/components/ui/button-variants";
import { TABELAS_INDEX_PATH as PATH } from "@/lib/public-route-paths";

const headingClass = "font-display text-2xl leading-tight";

const CONTENTS = [
  [
    "Classificação completa",
    "Pontos, jogos, vitórias, empates, derrotas, gols marcados, gols sofridos e saldo de cada clube.",
  ],
  [
    "Casa e fora",
    "Quem soma muito em casa e pouco fora costuma depender da própria torcida. Leve isso em conta na sua tática.",
  ],
  ["Forma recente", "Os últimos cinco resultados mostram quem está em alta antes da rodada."],
  ["Artilharia e assistências", "Os jogadores que mais decidem no campeonato."],
  ["Desfalques", "Atletas lesionados ou suspensos, segundo a fonte dos dados."],
] as const;

export function TablesIndex() {
  return (
    <>
      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-12 px-4 py-6 sm:px-6 sm:py-12">
        <div>
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">
            Tabelas das principais ligas
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Veja a classificação da temporada atual, quem rende melhor em casa e fora, o melhor
            ataque, a melhor defesa, os últimos cinco resultados e os jogadores lesionados. Use a
            tabela para escolher o clube da sua carreira de técnico.
          </p>
        </div>
        <section aria-labelledby="tables-men">
          <h2 id="tables-men" className={`mb-4 ${headingClass}`}>
            Ligas masculinas
          </h2>
          <LeagueLinks />
        </section>
        <section aria-labelledby="tables-how">
          <h2 id="tables-how" className={headingClass}>
            O que cada tabela mostra
          </h2>
          <dl className="mt-4 grid gap-x-8 sm:grid-cols-2">
            {CONTENTS.map(([name, text]) => (
              <div key={name} className="border-t border-border py-3">
                <dt className="font-semibold">{name}</dt>
                <dd className="mt-1 text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="tables-career">
          <h2 id="tables-career" className={headingClass}>
            Da tabela real para a sua carreira
          </h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">
            Antes de criar sua carreira de técnico, veja como o clube está de verdade. Um time na
            parte de baixo da tabela é um desafio de reconstrução. Um líder exige manter o nível com
            o elenco cansado e a cobrança da diretoria. Os dados vêm de uma fonte esportiva externa
            e podem chegar com algumas horas de atraso em dia de rodada.
          </p>
          <Link
            to="/new"
            className={buttonVariants({ size: "lg", className: "mt-6 max-sm:hidden" })}
          >
            Escolher meu clube e começar
          </Link>
        </section>
        <PublicLinks exclude={PATH} />
      </main>
      <StickyPlayCta />
    </>
  );
}
