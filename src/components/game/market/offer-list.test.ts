import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/components/ui/button", () => ({
  Button: ({ children, variant = "default" }: { children: unknown; variant?: string }) =>
    createElement("button", { "data-variant": variant }, children as string),
}));

import { initCareer } from "@/game/career";
import type { CareerState, TransferOffer } from "@/game/types";
import { OfferList } from "./OfferList";

const career = initCareer("bra", "fla", "Ana");
const wanted = Object.values(career.players)
  .filter((p) => p.clubId === career.clubId && p.pos !== "GK" && p.value > 1)
  .slice(0, 3);
/** One offer for each player, by the share of his worth it pays. */
const draw = (...shares: number[]) => {
  const offers = shares.map((share, i): TransferOffer => ({
    id: `o${i}`,
    playerId: wanted[i]!.id,
    clubId: "pal",
    amount: wanted[i]!.value * share,
    wage: 1,
    season: career.season,
    round: career.round,
    expiresRound: career.round + 2,
  }));
  const state: CareerState = { ...career, offers };
  const html = renderToStaticMarkup(
    createElement(OfferList, { career: state, offers, locked: false, update: () => true }),
  );
  return { html, order: wanted.map((p) => html.indexOf(`quer ${p.name}`)) };
};

describe("the offers waiting for an answer", () => {
  it("come from the best price to the worst", () => {
    const { order } = draw(0.8, 1.2, 1);
    expect(order[1]).toBeLessThan(order[2]!);
    expect(order[2]).toBeLessThan(order[0]!);
  });

  it("only make a sale stand out when it pays what the player is worth", () => {
    expect(draw(0.8, 1.2).html.match(/data-variant="default"/g)).toHaveLength(1);
    expect(draw(0.8, 0.9).html).not.toContain('data-variant="default"');
  });

  it("say what refusing costs once, not on every row", () => {
    const { html } = draw(0.8, 1.2, 1);
    expect(html.match(/Recusar tira/g)).toHaveLength(1);
  });
});
