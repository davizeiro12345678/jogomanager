import { Link } from "@tanstack/react-router";

import { ArticleHome } from "@/components/article-parts";
import { buttonVariants } from "@/components/ui/button-variants";
import { PublicLinks } from "@/components/PublicLinks";

import { CREATOR } from "@/content/creator";
import { CreatorDetails } from "@/components/creator/CreatorDetails";

import { CommunityInvite } from "@/components/CommunityInvite";

import { SOBRE_PATH as PATH } from "@/lib/public-route-paths";
import { fillMessage } from "@/i18n/feature-messages";
import { usePageMessages } from "@/i18n/page-messages";
import { aboutMessages } from "@/i18n/pages/about";
import { richText } from "@/i18n/rich-text";

// Dados de catálogo não entram no JS da página "Sobre". Consulte o catálogo no jogo.
export function SobrePage() {
  const words = usePageMessages(aboutMessages);
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>{words.title}</h1>
        <p className="article-intro">{words.intro}</p>
        <div className="article-actions">
          <Link to="/new" className={buttonVariants({ size: "lg" })}>
            {words.start}
          </Link>
          <Link to="/guias" className={buttonVariants({ size: "lg", variant: "outline" })}>
            {words.guides}
          </Link>
        </div>

        {words.blocks.map((b) => (
          <section key={b.title}>
            <h2>{b.title}</h2>
            <p>{b.body}</p>
          </section>
        ))}

        <section>
          <h2>{words.makerTitle}</h2>
          <p>
            {richText(fillMessage(words.maker, { name: CREATOR.name }), {
              b: (name) => <strong>{name}</strong>,
            })}
          </p>
          <div className="article-actions">
            <a
              href={CREATOR.youtube}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline" })}
            >
              {fillMessage(words.channel, { channel: CREATOR.youtubeLabel })}
            </a>
            <Link to="/criador" className={buttonVariants({ variant: "outline" })}>
              {words.creator}
            </Link>
          </div>
        </section>

        <CreatorDetails />

        <section>
          <h2>{words.firstTitle}</h2>
          <p>{words.first}</p>
        </section>
        <section aria-labelledby="sobre-escolher-modo">
          <h2 id="sobre-escolher-modo">{words.modeTitle}</h2>
          <section aria-labelledby="sobre-carreira">
            <h3 id="sobre-carreira">{words.careerTitle}</h3>
            <p>{richText(words.career, { a: (text) => <Link to="/guias">{text}</Link> })}</p>
          </section>
          <section aria-labelledby="sobre-partida">
            <h3 id="sobre-partida">{words.matchTitle}</h3>
            <p>
              {richText(words.match, { a: (text) => <Link to="/partida-rapida">{text}</Link> })}
            </p>
          </section>
          <section aria-labelledby="sobre-catalogo">
            <h3 id="sobre-catalogo">{words.dataTitle}</h3>
            <p>{richText(words.data, { a: (text) => <Link to="/tabelas">{text}</Link> })}</p>
          </section>
        </section>
      </article>
      <CommunityInvite />
      <PublicLinks exclude={PATH} />
    </main>
  );
}
