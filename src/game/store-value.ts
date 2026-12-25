/**
 * What each store offer is worth in the career, shown before checkout.
 * Rates come from the wallet rules the database enforces, so the shop never
 * promises more than the game actually delivers.
 */
import {
  CAREER_SERVICES,
  COIN_EXCHANGE,
  INJURY_RECOVERY_WEEKS,
  PREMIUM_SCOUT_REPORT_SIZE,
  SEASON_PASS_WEEKLY_COINS,
} from "@/lib/wallet-rules";

export interface OfferContents {
  coins: number;
  scoutReports: number;
  trainingBoosts: number;
  injuryTreatments: number;
  opponentReports: number;
  themes: string[];
}

export interface CareerBenefit {
  kind:
    | "weekly"
    | "endless"
    | "cancel"
    | "year"
    | "medical"
    | "tactical"
    | "training"
    | "scout"
    | "coins"
    | "cosmetic";
  /** The numbers of the sentence; the words are in product-messages.ts. */
  values: Record<string, number>;
  themes?: string[];
}

export interface CareerValue {
  /** Which sentence sums the offer up. */
  lead:
    | "leadYear"
    | "leadMonth"
    | "leadMedical"
    | "leadTactical"
    | "leadTraining"
    | "leadScout"
    | "leadCosmetic"
    | "leadCoins";
  /** Months charged by the yearly pass. */
  paidMonths: number;
  benefits: CareerBenefit[];
  /** Coins the same items would cost through the in-game exchange (0 when not comparable). */
  coinEquivalent: number;
}

/** Training boost effect, kept in sync with the boost activation server function. */
export const TRAINING_BOOST_DAYS = 7;
export const TRAINING_BOOST_EVOLUTION_PCT = 25;
export const TRAINING_BOOST_RECOVERY = 5;

export function parseOfferContents(raw: unknown): OfferContents | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  return {
    coins: num(r["coins"]),
    scoutReports: num(r["scoutReports"]),
    trainingBoosts: num(r["trainingBoosts"]),
    injuryTreatments: num(r["injuryTreatments"]),
    opponentReports: num(r["opponentReports"]),
    themes: Array.isArray(r["themes"])
      ? r["themes"].filter((t): t is string => typeof t === "string")
      : [],
  };
}

/** Annual pass is charged as 10 monthly payments for 12 months of pass. */
export const ANNUAL_PASS_PAID_MONTHS = 10;

export function careerValue(
  kind: string,
  contents: OfferContents | null,
  options: { annual?: boolean } = {},
): CareerValue {
  const paidMonths = ANNUAL_PASS_PAID_MONTHS;
  if (kind === "pass") {
    const monthly = SEASON_PASS_WEEKLY_COINS * 4;
    return {
      lead: options.annual ? "leadYear" : "leadMonth",
      paidMonths,
      benefits: [
        { kind: "weekly", values: { n: SEASON_PASS_WEEKLY_COINS, m: monthly } },
        { kind: "endless", values: { n: PREMIUM_SCOUT_REPORT_SIZE } },
        { kind: options.annual ? "year" : "cancel", values: {} },
      ],
      coinEquivalent: monthly,
    };
  }
  const c = contents ?? {
    coins: 0,
    scoutReports: 0,
    trainingBoosts: 0,
    injuryTreatments: 0,
    opponentReports: 0,
    themes: [],
  };
  const all: CareerBenefit[] = [
    { kind: "medical", values: { n: c.injuryTreatments, m: INJURY_RECOVERY_WEEKS } },
    { kind: "tactical", values: { n: c.opponentReports } },
    {
      kind: "training",
      values: {
        n: c.trainingBoosts,
        m: TRAINING_BOOST_EVOLUTION_PCT,
        r: TRAINING_BOOST_RECOVERY,
      },
    },
    {
      kind: "scout",
      values: { n: c.scoutReports, m: c.scoutReports * PREMIUM_SCOUT_REPORT_SIZE },
    },
    {
      kind: "coins",
      values: {
        n: c.coins,
        m: Math.floor(c.coins / COIN_EXCHANGE.scout_report),
        r: Math.floor(c.coins / COIN_EXCHANGE.training_boost),
      },
    },
    { kind: "cosmetic", values: { n: c.themes.length }, themes: c.themes },
  ];
  const coinEquivalent =
    c.coins +
    c.scoutReports * COIN_EXCHANGE.scout_report +
    c.trainingBoosts * COIN_EXCHANGE.training_boost +
    c.injuryTreatments * CAREER_SERVICES.injury_recovery.cost +
    c.opponentReports * CAREER_SERVICES.opponent_report.cost;
  const lead =
    c.injuryTreatments >= 3 && c.coins === 0
      ? "leadMedical"
      : c.opponentReports >= 3 && c.coins === 0
        ? "leadTactical"
        : c.trainingBoosts >= 3
          ? "leadTraining"
          : c.scoutReports >= 10
            ? "leadScout"
            : c.themes.length > 0 && c.coins <= 300
              ? "leadCosmetic"
              : "leadCoins";
  const benefits = all.filter((benefit) => benefit.values["n"]);
  return { lead, paidMonths, benefits, coinEquivalent };
}
