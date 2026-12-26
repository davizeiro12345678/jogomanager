import { Link } from "@tanstack/react-router";

import { ArticleHome } from "@/components/article-parts";
import { buttonVariants } from "@/components/ui/button-variants";
import { PublicLinks } from "@/components/PublicLinks";

import { CreatorStory } from "@/components/creator/CreatorStory";
import { CreatorDetails } from "@/components/creator/CreatorDetails";

import { DiscordLink } from "@/components/DiscordLink";

import { CREATOR } from "@/content/creator";
import { fillMessage } from "@/i18n/feature-messages";
import { usePageMessages } from "@/i18n/page-messages";
import { creatorPageMessages } from "@/i18n/pages/creator";
import { richText } from "@/i18n/rich-text";
import { CRIADOR_PATH as PATH } from "@/lib/public-route-paths";

export function Page() {
  const words = usePageMessages(creatorPageMessages);
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>{words.title}</h1>
        <p className="article-intro">{words.bio}</p>
        <p>
          {richText(
            fillMessage(words.identity, { name: CREATOR.name, channel: CREATOR.youtubeLabel }),
            {
              b: (name) => <strong>{name}</strong>,
              a: (channel) => (
                <a href={CREATOR.youtube} target="_blank" rel="noopener noreferrer">
                  {channel}
                </a>
              ),
            },
          )}
        </p>

        <CreatorStory words={words} />
        <CreatorDetails />

        <section>
          <h2>{words.talkTitle}</h2>
          <p>{words.talk}</p>
          <dl>
            <div>
              <dt>{words.mainEmail}</dt>
              <dd>
                <a href={`mailto:${CREATOR.primaryEmail}`}>{CREATOR.primaryEmail}</a>
              </dd>
            </div>
            <div>
              <dt>{words.otherEmail}</dt>
              <dd>
                <a href={`mailto:${CREATOR.secondaryEmail}`}>{CREATOR.secondaryEmail}</a>
              </dd>
            </div>
            <div>
              <dt>{words.discordProfile}</dt>
              <dd>
                {fillMessage(words.discordText, {
                  user: CREATOR.discordUsername,
                  name: CREATOR.discordDisplayName,
                })}
              </dd>
            </div>
          </dl>
          <p>{words.secrets}</p>
          <div className="article-actions">
            <DiscordLink className={buttonVariants({ variant: "outline" })}>
              {words.discord}
            </DiscordLink>
            <Link to="/contato" className={buttonVariants({ variant: "outline" })}>
              {words.contact}
            </Link>
          </div>
        </section>

        <section>
          <h2>{words.newsTitle}</h2>
          {words.news.map((entry) => (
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
