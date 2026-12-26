import { Link } from "@tanstack/react-router";
import type { HomeDetailsWords } from "@/i18n/pages/home-details";
import { richText } from "@/i18n/rich-text";

/**
 * Server-rendered editorial copy for the home page. It answers what visitors
 * search for ("jogo de técnico de futebol", "jogo grátis de futebol") with
 * facts about this game, so the page is not only a hero and buttons.
 */
export function HomeSearchGuide({ words }: { words: HomeDetailsWords }) {
  return (
    <>
      <section className="home-guide" aria-labelledby="home-what-is">
        <h2 id="home-what-is">{words.whatTitle}</h2>
        <div className="home-guide-columns">
          {words.what.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </section>

      <section className="home-guide" aria-labelledby="home-real-football">
        <h2 id="home-real-football">{words.realTitle}</h2>
        <p>
          {richText(words.real, {
            tables: (text) => <Link to="/tabelas">{text}</Link>,
            brasileirao: (text) => (
              <Link to="/tabelas/$slug" params={{ slug: "brasileirao-serie-a" }}>
                {text}
              </Link>
            ),
            premier: (text) => (
              <Link to="/tabelas/$slug" params={{ slug: "premier-league" }}>
                {text}
              </Link>
            ),
          })}
        </p>
        <p>
          {richText(words.compare, {
            compare: (text) => <Link to="/comparativo-jogos-manager">{text}</Link>,
            formations: (text) => <Link to="/melhores-formacoes">{text}</Link>,
            glossary: (text) => <Link to="/glossario-do-futebol">{text}</Link>,
          })}
        </p>
      </section>
    </>
  );
}
