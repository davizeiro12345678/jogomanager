/**
 * Conteúdo editorial da página do criador: como o jogo é feito e por quê.
 * Só descreve recursos que existem no projeto; os textos ficam no catálogo.
 */
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { ArticleQuestions, ArticleTable } from "@/components/article-parts";
import { FAQ_COUNT } from "@/content/faq";
import { fillMessage } from "@/i18n/feature-messages";
import type { CreatorWords } from "@/i18n/pages/creator";
import { richText } from "@/i18n/rich-text";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

const paragraphs = (texts: readonly string[]) => texts.map((text) => <p key={text}>{text}</p>);

export function CreatorStory({ words }: { words: CreatorWords }) {
  const updates = words.news.reduce((total, entry) => total + entry.items.length, 0);

  return (
    <div className="article-body">
      <Section id="why" title={words.whyTitle}>
        {paragraphs(words.why)}
      </Section>

      <Section id="pillars" title={words.pillarsTitle}>
        <p>{words.pillarsIntro}</p>
        <div className="article-grid">
          {words.pillars.map((pillar) => (
            <div key={pillar.title}>
              <h3>{pillar.title}</h3>
              <p>{pillar.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section id="how" title={words.howTitle}>
        <p>{words.howIntro}</p>
        <ArticleTable caption={words.techCaption} head={words.techHead} rows={words.techRows} />
        <p>{words.howEnd}</p>
      </Section>

      <Section id="world" title={words.worldTitle}>
        {words.world.map((text) => (
          <p key={text}>{richText(text, { a: (label) => <Link to="/tabelas">{label}</Link> })}</p>
        ))}
      </Section>

      <Section id="modes" title={words.modesTitle}>
        <p>{words.modesIntro}</p>
        <ArticleTable caption={words.modesCaption} head={words.modesHead} rows={words.modesRows} />
        <p>{words.modesEnd}</p>
      </Section>

      <Section id="devices" title={words.devicesTitle}>
        {paragraphs(words.devices)}
      </Section>

      <Section id="values" title={words.valuesTitle}>
        <ul>
          {words.values.map((text) => (
            <li key={text}>{richText(text, { b: (label) => <strong>{label}</strong> })}</li>
          ))}
        </ul>
      </Section>

      <Section id="timeline" title={words.timelineTitle}>
        <p>{fillMessage(words.timeline, { n: words.news.length, updates })}</p>
        <ArticleTable
          caption={words.timelineCaption}
          head={words.timelineHead}
          rows={words.news.map((entry) => [entry.title, entry.date, entry.items.length])}
        />
      </Section>

      <Section id="business" title={words.businessTitle}>
        <p>{richText(words.business, { a: (label) => <Link to="/produtos">{label}</Link> })}</p>
      </Section>

      <Section id="match-inside" title={words.insideTitle}>
        {paragraphs(words.inside)}
      </Section>

      <Section id="creator-faq" title={words.faqTitle}>
        <ArticleQuestions items={words.faq} />
      </Section>

      <Section id="feedback" title={words.feedbackTitle}>
        <p>{words.feedback}</p>
        <ol>
          {words.feedbackSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p>
          {richText(fillMessage(words.feedbackEnd, { n: FAQ_COUNT }), {
            faq: (label) => <Link to="/perguntas-frequentes">{label}</Link>,
            guides: (label) => <Link to="/guias">{label}</Link>,
            glossary: (label) => <Link to="/glossario-do-futebol">{label}</Link>,
          })}
        </p>
      </Section>
    </div>
  );
}
