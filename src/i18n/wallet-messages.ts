import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  wallet: "Sua carteira",
  coins: "Moedas",
  reports: "Relatórios de olheiro",
  boosts: "Treinos turbinados",
  treatments: "Tratamentos de lesão",
  rival: "Relatórios do adversário",
  pass: "Passe ativo até {date}.",
  themes: "Visuais liberados: {list}.",

  trade: "Trocar moedas",
  scout_report: "1 relatório de olheiro por {n}",
  training_boost: "1 treino turbinado por {n}",
  traded: "Troca feita. O item está na sua carteira.",
  short: "Faltam moedas para esta troca.",
  failed: "Não foi possível agora. Tente de novo.",
  claim: "Pegar as {n} moedas da semana",
  claimed: "{n} moedas do passe entraram na carteira.",
  next: "As próximas moedas do passe chegam em {date}.",

  coupon: "Código do cupom",
  redeem: "Usar cupom",
  got: "Cupom aceito. Entraram na carteira: {list}.",
  gotCoins: "{n} moedas",
  gotReports: "relatórios de olheiro ({n})",
  gotBoosts: "treinos turbinados ({n})",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    wallet: "Your wallet",
    coins: "Coins",
    reports: "Scout reports",
    boosts: "Boosted trainings",
    treatments: "Injury treatments",
    rival: "Opponent reports",
    pass: "Pass active until {date}.",
    themes: "Looks unlocked: {list}.",

    trade: "Trade coins",
    scout_report: "1 scout report for {n}",
    training_boost: "1 boosted training for {n}",
    traded: "Trade done. The item is in your wallet.",
    short: "You need more coins for this trade.",
    failed: "Not possible right now. Try again.",
    claim: "Collect this week's {n} coins",
    claimed: "{n} pass coins are in your wallet.",
    next: "The next pass coins arrive on {date}.",

    coupon: "Coupon code",
    redeem: "Use coupon",
    got: "Coupon accepted. Added to your wallet: {list}.",
    gotCoins: "{n} coins",
    gotReports: "scout reports ({n})",
    gotBoosts: "boosted trainings ({n})",
  },
  es: {
    wallet: "Tu cartera",
    coins: "Monedas",
    reports: "Informes de ojeador",
    boosts: "Entrenamientos potenciados",
    treatments: "Tratamientos de lesión",
    rival: "Informes del rival",
    pass: "Pase activo hasta el {date}.",
    themes: "Aspectos desbloqueados: {list}.",

    trade: "Cambiar monedas",
    scout_report: "1 informe de ojeador por {n}",
    training_boost: "1 entrenamiento potenciado por {n}",
    traded: "Cambio hecho. El artículo está en tu cartera.",
    short: "Faltan monedas para este cambio.",
    failed: "No es posible ahora. Inténtalo de nuevo.",
    claim: "Recoger las {n} monedas de la semana",
    claimed: "{n} monedas del pase entraron en tu cartera.",
    next: "Las próximas monedas del pase llegan el {date}.",

    coupon: "Código del cupón",
    redeem: "Usar cupón",
    got: "Cupón aceptado. Entraron en tu cartera: {list}.",
    gotCoins: "{n} monedas",
    gotReports: "informes de ojeador ({n})",
    gotBoosts: "entrenamientos potenciados ({n})",
  },
};
export const walletMessages = (lang: Lang) => featureMessages(lang, messages);
