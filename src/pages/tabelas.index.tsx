import { Link } from "@tanstack/react-router";

import { LeagueLinks } from "@/components/LeagueExtras";
import { PublicLinks } from "@/components/PublicLinks";
import { StickyPlayCta } from "@/components/StickyPlayCta";
import { buttonVariants } from "@/components/ui/button-variants";
import { usePageMessages } from "@/i18n/page-messages";
import { tablesMessages } from "@/i18n/pages/tables";
import { TABELAS_INDEX_PATH as PATH } from "@/lib/public-route-paths";

const headingClass = "font-display text-2xl leading-tight";

export function TablesIndex() {
  const words = usePageMessages(tablesMessages);
  return (
    <>
      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-12 px-4 py-6 sm:px-6 sm:py-12">
        <div>
          <h1 className="font-display text-3xl leading-tight sm:text-4xl">{words.title}</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">{words.intro}</p>
        </div>
        <section aria-labelledby="tables-men">
          <h2 id="tables-men" className={`mb-4 ${headingClass}`}>
            {words.men}
          </h2>
          <LeagueLinks />
        </section>
        <section aria-labelledby="tables-how">
          <h2 id="tables-how" className={headingClass}>
            {words.contentsTitle}
          </h2>
          <dl className="mt-4 grid gap-x-8 sm:grid-cols-2">
            {words.contents.map(({ name, text }) => (
              <div key={name} className="border-t border-border py-3">
                <dt className="font-semibold">{name}</dt>
                <dd className="mt-1 text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="tables-career">
          <h2 id="tables-career" className={headingClass}>
            {words.careerTitle}
          </h2>
          <p className="mt-4 max-w-2xl text-muted-foreground">{words.career}</p>
          <Link
            to="/new"
            className={buttonVariants({ size: "lg", className: "mt-6 max-sm:hidden" })}
          >
            {words.start}
          </Link>
        </section>
        <PublicLinks exclude={PATH} />
      </main>
      <StickyPlayCta />
    </>
  );
}
