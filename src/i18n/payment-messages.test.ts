import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { KNOWN_PAYMENT_ANSWERS, paymentAnswer, paymentMessages } from "./payment-messages";

const answers = ["guest-checkout.functions", "checkout-claim.functions", "coupons.functions"]
  .concat("embedded-checkout")
  .map((file) => readFileSync(new URL(`../lib/${file}.ts`, import.meta.url), "utf8"))
  .join("\n");

describe("answers from the payment server", () => {
  it("lists only sentences the server really says", () => {
    expect(KNOWN_PAYMENT_ANSWERS.filter((answer) => !answers.includes(answer))).toEqual([]);
  });

  it.each(["en", "es"] as const)("has one %s sentence for each", (lang) => {
    const words = paymentMessages(lang);
    expect(words.known.split("|")).toHaveLength(KNOWN_PAYMENT_ANSWERS.length);
    expect(paymentAnswer("Cupom não encontrado.", words)).toMatch(/^(Coupon not|Cupón no)/);
    expect(paymentAnswer("Você já usou este cupom.", words)).toMatch(/^(You have already|Ya us)/);
    expect(paymentAnswer("algo novo", words)).toBe(words.generic);
  });

  it("keeps the server's own words in Portuguese", () => {
    const words = paymentMessages("pt-BR");
    expect(paymentAnswer("Esta compra não é desta conta.", words)).toBe(
      "Esta compra não é desta conta.",
    );
    expect(paymentAnswer("", words)).toBe(words.generic);
  });
});
