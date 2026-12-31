import { Link } from "@tanstack/react-router";
import { useDeferredValue, useMemo, useState } from "react";

import { ArticleHome, ArticleQuestions } from "@/components/article-parts";
import { CommunityInvite } from "@/components/CommunityInvite";
import { PublicLinks } from "@/components/PublicLinks";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FAQ_COUNT, faqGroups, searchFaq } from "@/content/faq";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/context";
import guide from "@/i18n/pages/guide-perguntas-frequentes";
import { GuideProse } from "@/i18n/guide-text";
import { usePageMessages } from "@/i18n/page-messages";
import { PERGUNTAS_FREQUENTES_PATH as PATH } from "@/lib/public-route-paths";

export function Page() {
  const words = usePageMessages(guide);
  const locale = featureMessageLanguage(useT().lang);
  const all = useMemo(() => faqGroups(words, locale), [words, locale]);
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const groups = searchFaq(deferred, all);
  const found = groups.reduce((n, g) => n + g.questions.length, 0);
  const searching = deferred.trim() !== "";
  const answered = found === 0 ? words.none : found === 1 ? words.foundOne : words.found;
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1>{words.title}</h1>
        <p className="article-intro">
          {fillMessage(words.intro, { n: FAQ_COUNT, themes: all.length })}
        </p>

        <Field label={words.search} hint={words.searchHint}>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={words.searchExample}
          />
        </Field>
        <p role="status" className="article-note">
          {searching ? fillMessage(answered, { n: found }) : null}
        </p>

        {searching ? null : (
          <nav aria-label={words.subjects}>
            <ul>
              {all.map((group) => (
                <li key={group.id}>
                  <a href={`#${group.id}`}>{group.title}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {groups.map((group) => (
          <section id={group.id} key={group.id}>
            <h2>{group.title}</h2>
            <p>{group.intro}</p>
            <ArticleQuestions items={group.questions} open={searching} />
          </section>
        ))}

        <section>
          <h2>{words.moreTitle}</h2>
          <p>{words.more}</p>
          <ul>
            <GuideProse words={words} of="links" as="li" />
          </ul>
        </section>

        <div className="article-actions">
          <Link to="/new" className={buttonVariants({ size: "lg" })}>
            {words.start}
          </Link>
        </div>
      </article>
      <CommunityInvite compact />
      <PublicLinks exclude={PATH} />
    </main>
  );
}
