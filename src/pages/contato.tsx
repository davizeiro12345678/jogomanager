import { Link, useLocation } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";

import { ArticleHome } from "@/components/article-parts";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { PublicLinks } from "@/components/PublicLinks";

import { SiteFooter } from "@/components/SiteFooter";

import { DiscordLink } from "@/components/DiscordLink";
import { CREATOR } from "@/content/creator";
import { CreatorDetails } from "@/components/creator/CreatorDetails";
import { CONTATO_PATH as PATH, MODERATION_ANCHOR } from "@/lib/public-route-paths";
import { reportRoomFromSearch } from "@/lib/support-report-context";
import { useT } from "@/i18n/provider";
import { creatorMessages } from "@/i18n/creator-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { moderationReviewMessages } from "@/i18n/moderation-review-messages";
import { usePageMessages } from "@/i18n/page-messages";
import { contactMessages } from "@/i18n/pages/contact";
import { richText } from "@/i18n/rich-text";

/** Where each subject of `channels` leads, in the same order. */
const CHANNEL_PATHS = ["/compras", "/perfil", "/chat", "/privacidade", "/cadastro"] as const;

const SupportTicketForm = lazy(() =>
  import("@/components/support/SupportTicketForm").then((module) => ({
    default: module.SupportTicketForm,
  })),
);

const ModerationReviewCenter = lazy(() =>
  import("@/components/support/ModerationReviewCenter").then((module) => ({
    default: module.ModerationReviewCenter,
  })),
);

export function ContatoPage() {
  const { lang } = useT();
  const words = usePageMessages(contactMessages);
  const copy = creatorMessages(lang);
  const moderationCopy = moderationReviewMessages(lang);
  // Render the same initial HTML on server and browser, then open contextually.
  const [supportOpen, setSupportOpen] = useState(false);
  const [moderationOpen, setModerationOpen] = useState(false);
  const hash = useLocation({ select: (location) => location.hash });
  useEffect(() => {
    if (hash === MODERATION_ANCHOR) setModerationOpen(true);
  }, [hash]);
  useEffect(() => {
    if (reportRoomFromSearch(window.location.search) !== null) setSupportOpen(true);
  }, []);
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>{words.title}</h1>
        <p className="article-intro">{words.intro}</p>
        <p className="article-note">
          {richText(words.updated, { time: (date) => <time dateTime="2026-12-30">{date}</time> })}
        </p>

        <section aria-labelledby="support-ticket-title">
          <h2 id="support-ticket-title">{copy.supportTitle}</h2>
          <p>{copy.supportDescription}</p>
          {supportOpen ? (
            <Suspense fallback={<p role="status">{copy.supportLoading}</p>}>
              <SupportTicketForm />
            </Suspense>
          ) : (
            <Button size="lg" onClick={() => setSupportOpen(true)}>
              {copy.supportStart}
            </Button>
          )}
        </section>

        <section id={MODERATION_ANCHOR} aria-label={moderationCopy.sectionAria}>
          <h2>{moderationCopy.title}</h2>
          <p>{moderationCopy.centerIntro}</p>
          {moderationOpen ? (
            <Suspense fallback={<p role="status">{moderationCopy.loading}</p>}>
              <ModerationReviewCenter />
            </Suspense>
          ) : (
            <Button variant="outline" onClick={() => setModerationOpen(true)}>
              {moderationCopy.open}
            </Button>
          )}
        </section>

        <section>
          <h2>{words.officialTitle}</h2>
          <p>{words.official}</p>
          <dl>
            <div>
              <dt>{words.mainEmail}</dt>
              <dd>
                <a href={`mailto:${CREATOR.primaryEmail}`} className="active article-tap">
                  {CREATOR.primaryEmail}
                </a>
              </dd>
            </div>
            <div>
              <dt>{words.otherEmail}</dt>
              <dd>
                <a href={`mailto:${CREATOR.secondaryEmail}`} className="active article-tap">
                  {CREATOR.secondaryEmail}
                </a>
              </dd>
            </div>
            <div>
              <dt>WhatsApp</dt>
              <dd>
                <a
                  href="https://wa.me/5527997294771"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="active article-tap"
                >
                  +55 27 99729-4771
                </a>
              </dd>
            </div>
            <div>
              <dt>{words.discord}</dt>
              <dd>
                <p>
                  {fillMessage(words.discordText, {
                    user: CREATOR.discordUsername,
                    name: CREATOR.discordDisplayName,
                  })}
                </p>
              </dd>
            </div>
          </dl>
          <DiscordLink className={buttonVariants({ variant: "outline" })}>
            {words.discordJoin}
          </DiscordLink>
          <p>{richText(words.warning, { b: (text) => <strong>{text}</strong> })}</p>
        </section>

        <section>
          <h2>{words.reproduceTitle}</h2>
          <ol>
            {words.reproduce.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        {words.channels.map((channel, i) => (
          <section key={channel.title}>
            <h2>{channel.title}</h2>
            <p>{channel.body}</p>
            <Link to={CHANNEL_PATHS[i]!} className={buttonVariants({ variant: "outline" })}>
              {channel.cta}
            </Link>
          </section>
        ))}

        <CreatorDetails />
      </article>
      <PublicLinks exclude={PATH} />
      <SiteFooter path={PATH} />
    </main>
  );
}
