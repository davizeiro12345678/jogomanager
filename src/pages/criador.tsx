import { Link } from "@tanstack/react-router";

import { ArticleHome } from "@/components/article-parts";
import { buttonVariants } from "@/components/ui/button-variants";
import { PublicLinks } from "@/components/PublicLinks";

import { CreatorStory } from "@/components/creator/CreatorStory";
import { CreatorDetails } from "@/components/creator/CreatorDetails";

import { DiscordLink } from "@/components/DiscordLink";

import { CHANGELOG } from "@/content/changelog";
import { CREATOR } from "@/content/creator";
import { CRIADOR_PATH as PATH } from "@/lib/public-route-paths";

export function Page() {
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>Sobre o criador</h1>
        <p className="article-intro">{CREATOR.bio}</p>
        <p>
          <strong>{CREATOR.name}</strong>, {CREATOR.role.toLowerCase()}. Canal no YouTube:{" "}
          <a href={CREATOR.youtube} target="_blank" rel="noopener noreferrer">
            {CREATOR.youtubeLabel}
          </a>
        </p>

        <CreatorStory />
        <CreatorDetails />

        <section>
          <h2>Fale com o criador</h2>
          <p>
            Para sugestões, dúvidas sobre desenvolvimento ou colaborações, use os canais oficiais.
            Pedidos sobre compras ou dados de conta devem ir para o suporte, sem divulgar
            informações privadas em canais públicos.
          </p>
          <dl>
            <div>
              <dt>E-mail principal</dt>
              <dd>
                <a href={`mailto:${CREATOR.primaryEmail}`}>{CREATOR.primaryEmail}</a>
              </dd>
            </div>
            <div>
              <dt>E-mail secundário</dt>
              <dd>
                <a href={`mailto:${CREATOR.secondaryEmail}`}>{CREATOR.secondaryEmail}</a>
              </dd>
            </div>
            <div>
              <dt>Perfil do criador no Discord</dt>
              <dd>
                {CREATOR.discordUsername} ({CREATOR.discordDisplayName}). É o perfil pessoal; para
                entrar na comunidade, use o convite oficial abaixo.
              </dd>
            </div>
          </dl>
          <p>Não compartilhe senhas nem códigos de autenticação.</p>
          <div className="article-actions">
            <DiscordLink className={buttonVariants({ variant: "outline" })}>
              Comunidade no Discord
            </DiscordLink>
            <Link to="/contato" className={buttonVariants({ variant: "outline" })}>
              Contato e suporte
            </Link>
          </div>
        </section>

        <section>
          <h2>Novidades</h2>
          {CHANGELOG.map((entry) => (
            <section key={`${entry.date}-${entry.title}`}>
              <h3>{entry.title}</h3>
              <p className="article-note">{entry.date}</p>
              <ul>
                {entry.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      </article>
      <PublicLinks exclude={PATH} />
    </main>
  );
}
