import { Link } from "@tanstack/react-router";

import { CREATOR } from "@/content/creator";
import { shareDestinations } from "@/lib/share";
import { DISCORD_INVITE } from "@/content/community";

/**
 * Rodapé de confiança das páginas públicas.
 *
 * Reúne os sinais que buscadores e leitores procuram: quem escreve, quando o
 * conteúdo foi revisado, onde estão as políticas, como falar com a gente,
 * fontes externas consultadas e botões de compartilhamento.
 */

/** Data da última revisão editorial do conteúdo público. */
export const CONTENT_UPDATED = "2026-10-23";
// The editorial timestamp is fixed. Avoid initializing ICU on every hydration
// and footer rerender; the regression verifies this copy against the ISO date.
const CONTENT_UPDATED_LABEL = "23 de outubro de 2026";

const SOURCES = [
  {
    href: "https://www.theifab.com/laws-of-the-game-documents/",
    label: "IFAB — Regras do Jogo",
  },
  {
    href: "https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a",
    label: "CBF — tabela do Brasileirão",
  },
  {
    href: "https://www.thesportsdb.com/",
    label: "TheSportsDB — escudos e elencos",
  },
  {
    href: "https://www.football-data.org/",
    label: "football-data.org — tabelas e calendários",
  },
];

const linkClass =
  "inline-flex min-h-11 min-w-6 items-center underline-offset-4 hover:text-foreground hover:underline";
const headingClass = "font-sans text-sm font-semibold text-foreground";
const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export function SiteFooter({ path = "/" }: { path?: string }) {
  const url = `https://jogomanager.com${path}`;

  return (
    <footer className="border-t border-border pt-8 text-sm text-muted-foreground">
      <div className="grid gap-8 sm:grid-cols-2">
        <section>
          <h2 className={headingClass}>Quem escreve</h2>
          <p className="mt-2">
            Jogo e textos criados por <strong className="text-foreground">{CREATOR.name}</strong>.
            Revisado em <time dateTime={CONTENT_UPDATED}>{CONTENT_UPDATED_LABEL}</time>.
          </p>
          <ul className="mt-1">
            <li>
              <Link to="/criador" className={linkClass}>
                Conheça o criador
              </Link>
            </li>
            <li>
              <a href={CREATOR.youtube} {...external} className={linkClass}>
                Canal no YouTube: {CREATOR.youtubeLabel}
              </a>
            </li>
          </ul>
        </section>

        <section>
          <h2 className={headingClass}>Sobre o jogo</h2>
          <ul className="mt-1">
            <li>
              <a href={DISCORD_INVITE} {...external} className={linkClass}>
                Comunidade no Discord
              </a>
            </li>
            <li>
              <Link to="/sobre" className={linkClass}>
                Sobre o jogo
              </Link>
            </li>
            <li>
              <Link to="/contato" className={linkClass}>
                Contato e suporte
              </Link>
            </li>
            <li>
              <Link to="/privacidade" className={linkClass}>
                Política de privacidade
              </Link>
            </li>
            <li>
              <Link to="/termos" className={linkClass}>
                Termos de uso
              </Link>
            </li>
          </ul>
        </section>

        <section>
          <h2 className={headingClass}>Fontes consultadas</h2>
          <ul className="mt-1">
            {SOURCES.map((s) => (
              <li key={s.href}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={linkClass}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className={headingClass}>Compartilhar</h2>
          <ul className="mt-1 flex flex-wrap gap-x-4">
            {shareDestinations(url).map((s) => (
              <li key={s.id}>
                <a
                  href={s.href}
                  {...external}
                  aria-label={`Compartilhar no ${s.label}`}
                  className={linkClass}
                >
                  {s.label}
                </a>
              </li>
            ))}
            <li>
              <Link to="/compartilhar" className={linkClass}>
                Outras formas
              </Link>
            </li>
          </ul>
        </section>
      </div>

      <p className="mt-6">
        Jogo gratuito, sem anúncios e sem obrigação de compra. Compras opcionais são processadas
        pela Stripe.
      </p>
      <p className="mt-2">
        © {new Date().getFullYear()} Pro Football Manager 3D. Nomes de clubes e jogadores reais são
        citados apenas como referência esportiva pública.
      </p>
    </footer>
  );
}
