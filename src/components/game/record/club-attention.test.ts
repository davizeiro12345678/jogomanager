import { describe, expect, it } from "vitest";

import { cashAhead, weekOf } from "@/components/game/market/money-week";
import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";
import { attentionText } from "./attention-text";
import { clubAttention } from "./club-attention";

const career = initCareer("bra", "flu", "Ana");
const moneyOf = (state: CareerState) => clubAttention(state).find(({ kind }) => kind === "money");

describe("what the club page says about the money", () => {
  it("is the same whether the next match is at home or away", () => {
    const flipped = {
      ...career,
      fixtures: career.fixtures.map((f) =>
        f.round === career.round ? { ...f, home: f.away, away: f.home } : f,
      ),
    };
    expect(moneyOf(flipped)?.tone).toBe(moneyOf(career)?.tone);
  });

  it("says how much a club in debt owes, never when its cash runs out", () => {
    const owing = { ...career, finances: { ...career.finances, budget: -3 } };
    const { title, body } = attentionText(moneyOf(owing)!, owing, "pt-BR");
    expect(title).toBe("As contas não fecham");
    expect(body).toContain("O caixa já está negativo: -€3,0M.");
    expect(body).not.toContain("acaba");
  });

  it("gives the week and the last round the finance page gives", () => {
    const poor = { ...career, finances: { ...career.finances, budget: 5 } };
    const item = moneyOf(poor)!;
    expect(item).toMatchObject({ week: weekOf(poor, true), endsIn: cashAhead(poor).endsIn });
    const { endsIn } = cashAhead(poor);
    expect(endsIn).not.toBeNull();
    for (const lang of ["pt-BR", "en", "es"] as const) {
      const { body } = attentionText(item, poor, lang);
      expect(body).toContain(String(endsIn));
      expect(body).not.toMatch(/[{}]/);
    }
  });
});
