import { Star } from "lucide-react";

import { keyAttributes } from "@/game/player-career/attributes";
import type { AttributeGroup, PlayerCareerState } from "@/game/player-career/types";
import { attributeList, traitList } from "@/i18n/athlete-attribute-messages";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

const OUTFIELD: AttributeGroup[] = ["tecnico", "fisico", "mental", "defensivo"];
const KEEPER: AttributeGroup[] = ["goleiro", "mental", "fisico", "tecnico", "defensivo"];

export function PlayerAttributesTab({ state }: { state: PlayerCareerState }) {
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  const attributes = attributeList(lang);
  const decisive = keyAttributes(state.position).slice(0, 5);
  return (
    <>
      <div className="athlete-columns">
        {(state.position === "GOL" ? KEEPER : OUTFIELD).map((group) => {
          const list = attributes.filter((item) => item.group === group);
          const total = list.reduce((sum, item) => sum + (state.attrs[item.key] ?? 0), 0);
          return (
            <section key={group} className="athlete-block">
              <h2>{text[`group_${group}`]}</h2>
              <p className="athlete-note">
                {fillMessage(text.average, { n: Math.round(total / list.length) })}
              </p>
              <dl className="athlete-facts">
                {list.map((item) => {
                  const value = Math.round(state.attrs[item.key] ?? 0);
                  return (
                    <div key={item.key}>
                      <dt>
                        {item.label}
                        {decisive.includes(item.key) ? (
                          <Star
                            className="athlete-star"
                            size={16}
                            role="img"
                            aria-label={text.keyAttribute}
                          />
                        ) : null}
                      </dt>
                      <dd data-level={value >= 75 ? "high" : value < 45 ? "low" : undefined}>
                        {value}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          );
        })}
      </div>
      <p className="athlete-note athlete-legend">
        <Star className="athlete-star" size={16} aria-hidden="true" /> {text.keyAttribute}
      </p>
      <section className="athlete-block">
        <h2>{text.traits}</h2>
        <p className="athlete-note">{text.traitsHint}</p>
        <ul className="athlete-traits">
          {traitList(lang).map((trait) => {
            const earned = state.traits.includes(trait.key);
            return (
              <li key={trait.key} data-earned={earned}>
                <strong>{trait.label}</strong>
                <span>{earned ? text.earned : trait.hint}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
