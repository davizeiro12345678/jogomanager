import { Link } from "@tanstack/react-router";

import { CREATOR } from "@/content/creator";
import { shareDestinations } from "@/lib/share";
import { DISCORD_INVITE } from "@/content/community";
import { fillMessage } from "@/i18n/feature-messages";
import { usePageMessages } from "@/i18n/page-messages";
import { footerMessages } from "@/i18n/pages/footer";
import { richText } from "@/i18n/rich-text";

/**
 * Rodapé de confiança das páginas públicas.
 *
 * Reúne os sinais que buscadores e leitores procuram: quem escreve, quando o
 * conteúdo foi revisado, onde estão as políticas, como falar com a gente,
 * fontes externas consultadas e botões de compartilhamento.
 */

/**
 * Data da última revisão editorial do conteúdo público. Por extenso ela já vem
 * escrita em cada idioma: montar a data aqui iniciaria o ICU em toda hidratação.
 */
export const CONTENT_UPDATED = "2026-10-23";

/** Na ordem de `sourceNames`, no catálogo do rodapé. */
const SOURCES = [
  "https://www.theifab.com/laws-of-the-game-documents/",
  "https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a",
  "https://www.thesportsdb.com/",
  "https://www.football-data.org/",
];

const linkClass =
  "inline-flex min-h-11 min-w-11 items-center underline-offset-4 hover:text-foreground hover:underline";
const headingClass = "font-sans text-sm font-semibold text-foreground";
const external = { target: "_blank", rel: "noopener noreferrer" } as const;

export function SiteFooter({ path = "/" }: { path?: string }) {
  const words = usePageMessages(footerMessages);
  const url = `https://jogomanager.com${path}`;

  return (
    <footer className="border-t border-border pt-8 text-sm text-muted-foreground">
      <div className="grid gap-8 sm:grid-cols-2">
        <section>
          <h2 className={headingClass}>{words.writers}</h2>
          <p className="mt-2">
            {richText(fillMessage(words.credit, { name: CREATOR.name }), {
              b: (name) => <strong className="text-foreground">{name}</strong>,
              time: (date) => <time dateTime={CONTENT_UPDATED}>{date}</time>,
            })}
          </p>
          <ul className="mt-1">
            <li>
              <Link to="/criador" className={linkClass}>
                {words.creator}
              </Link>
            </li>
            <li>
              <a href={CREATOR.youtube} {...external} className={linkClass}>
                {fillMessage(words.channel, { channel: CREATOR.youtubeLabel })}
              </a>
            </li>
          </ul>
        </section>

        <section>
          <h2 className={headingClass}>{words.about}</h2>
          <ul className="mt-1">
            <li>
              <a href={DISCORD_INVITE} {...external} className={linkClass}>
                {words.discord}
              </a>
            </li>
            <li>
              <Link to="/sobre" className={linkClass}>
                {words.about}
              </Link>
            </li>
            <li>
              <Link to="/contato" className={linkClass}>
                {words.contact}
              </Link>
            </li>
            <li>
              <Link to="/privacidade" className={linkClass}>
                {words.privacy}
              </Link>
            </li>
            <li>
              <Link to="/termos" className={linkClass}>
                {words.terms}
              </Link>
            </li>
          </ul>
        </section>

        <section>
          <h2 className={headingClass}>{words.sources}</h2>
          <ul className="mt-1">
            {SOURCES.map((href, i) => (
              <li key={href}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={linkClass}
                >
                  {words.sourceNames[i]}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className={headingClass}>{words.share}</h2>
          <ul className="mt-1 flex flex-wrap gap-x-4">
            {shareDestinations(url, words.shareText).map((s) => (
              <li key={s.id}>
                <a
                  href={s.href}
                  {...external}
                  aria-label={fillMessage(words.shareOn, { network: s.label })}
                  className={linkClass}
                >
                  {s.label}
                </a>
              </li>
            ))}
            <li>
              <Link to="/compartilhar" className={linkClass}>
                {words.shareMore}
              </Link>
            </li>
          </ul>
        </section>
      </div>

      <p className="mt-6">{words.free}</p>
      <p className="mt-2">{fillMessage(words.names, { year: new Date().getFullYear() })}</p>
    </footer>
  );
}
