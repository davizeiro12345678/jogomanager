import { CREATOR } from "@/content/creator";
import { useT } from "@/i18n/provider";
import { creatorMessages } from "@/i18n/creator-messages";

/** Public details supplied by the project owner for the information pages. */
export function CreatorDetails() {
  const { lang } = useT();
  const copy = creatorMessages(lang);
  return (
    <section aria-labelledby="creator-details-title">
      <h2 id="creator-details-title">{copy.title}</h2>
      <dl>
        <div>
          <dt>{copy.owner}</dt>
          <dd>{CREATOR.name}</dd>
        </div>
        <div>
          <dt>{copy.origin}</dt>
          <dd>{CREATOR.publicRegion}</dd>
        </div>
        <div>
          <dt>{copy.cpf}</dt>
          <dd aria-label={copy.cpf}>***.***.***-**</dd>
        </div>
      </dl>
      <p className="article-note">{copy.onlineSupport}</p>
    </section>
  );
}
