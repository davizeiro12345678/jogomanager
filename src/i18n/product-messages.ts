import type { CareerValue } from "@/game/store-value";
import { featureMessages, type FeatureMessages, fillMessage } from "./feature-messages";
import type { Lang } from "./locale-catalog";

type Locale = "pt" | "en" | "es";

const KEYS =
  "coins_starter|coins_small|coins_medium|coins_large|celebration_pack|stadium_pack|scout_pack|training_pack|theme_pack|starter_bundle|club_kit_pack|tactical_pack|medical_pack|season_pass|season_pass_annual";
const NAMES: Readonly<Record<Locale, string>> = {
  pt: "Moedas iniciais|Punhado de moedas|Baú de moedas|Cofre de moedas|Pacote de comemorações|Pacote de estádio|Pacote de olheiros|Pacote de treino|Pacote de temas|Pacote de estreia|Kit do clube|Pacote análise tática|Pacote departamento médico|Passe de temporada|Passe de temporada anual",
  en: "Starter coins|Handful of coins|Chest of coins|Vault of coins|Celebration bundle|Stadium bundle|Scouting bundle|Training bundle|Theme bundle|Debut bundle|Club kit|Tactical analysis bundle|Medical bundle|Season pass|Yearly season pass",
  es: "Monedas iniciales|Puñado de monedas|Cofre de monedas|Caja fuerte de monedas|Paquete de celebraciones|Paquete de estadio|Paquete de ojeadores|Paquete de entrenamiento|Paquete de temas|Paquete de estreno|Kit del club|Paquete de análisis táctico|Paquete médico|Pase de temporada|Pase de temporada anual",
};
/** `saved` is the name in the shop's own catalogue, in Portuguese. */
export function productName(key: string, locale: Locale, saved?: string): string {
  const place = KEYS.split("|").indexOf(key.replace("_monthly", ""));
  return (locale === "pt" && saved) || (NAMES[locale].split("|")[place] ?? saved ?? key);
}

const THEMES =
  "celebration_extra|stadium_mow|stadium_tifo|premium_gold|premium_carbon|neon_stadium";
const THEME_NAMES: Readonly<Record<Locale, string>> = {
  pt: "comemorações extras|cortes de gramado|mosaicos da torcida|tema dourado|tema carbono|estádio neon",
  en: "extra celebrations|pitch patterns|fan mosaics|gold theme|carbon theme|neon stadium",
  es: "celebraciones extra|cortes de césped|mosaicos de la afición|tema dorado|tema carbono|estadio neón",
};
export const themeNames = (themes: readonly string[], locale: Locale) =>
  themes
    .map(
      (theme) =>
        THEME_NAMES[locale].split("|")[THEMES.split("|").indexOf(theme)] ??
        theme.replace(/_/g, " "),
    )
    .join(", ");

const pt = {
  inside: "O que muda na sua carreira",
  leadYear: "12 meses de passe pelo preço de {n}.",
  leadMonth: "Recursos todo mês enquanto o passe estiver ativo.",
  leadMedical: "Traz seus titulares lesionados de volta mais cedo.",
  leadTactical: "Chega a cada jogo sabendo como o rival joga.",
  leadTraining: "Acelera a evolução do elenco.",
  leadScout: "Encontra talentos antes dos rivais.",
  leadCosmetic: "Muda o visual do clube, sem mexer no equilíbrio do jogo.",
  leadCoins: "Moedas para usar na carreira quando precisar.",

  weekly: "Moedas por semana: {n}",
  weeklyHint: "Cerca de {m} por mês.",
  endless: "Relatórios de olheiro sem limite",
  endlessHint: "Cada um mostra {n} jovens de até 23 anos.",
  cancel: "Cancele quando quiser",
  cancelHint: "Os benefícios valem até o fim do mês pago.",
  year: "2 meses grátis",
  yearHint: "Um pagamento por ano. Vale até o fim do ano pago.",
  medical: "Tratamentos de lesão: {n}",
  medicalHint: "Cada um tira {m} semanas da lesão de um jogador.",
  tactical: "Relatórios do adversário: {n}",
  tacticalHint: "Forma, pontos fortes e onde atacar.",
  training: "Semanas de treino turbinado: {n}",
  trainingHint: "+{m}% de evolução e +{r} de recuperação por semana.",
  scout: "Relatórios de olheiro: {n}",
  scoutHint: "Até {m} jovens com potencial e personalidade revelados.",
  coins: "Moedas: {n}",
  coinsHint: "Relatórios de olheiro que elas pagam: {m}.",
  coinsBothHint: "O que elas pagam: relatórios de olheiro ({m}) ou treinos turbinados ({r}).",
  cosmetic: "Visual exclusivo",
  cosmeticHint: "Só aparência, não altera resultados: {list}.",
  equals: "Equivale a {n} moedas nas trocas do jogo.",
  once: "Uma vez por conta.",
  month: "por mês",
  annual: "por ano",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    inside: "What changes in your career",
    leadYear: "12 months of pass for the price of {n}.",
    leadMonth: "Resources every month while the pass is active.",
    leadMedical: "Brings your injured starters back sooner.",
    leadTactical: "You reach each match knowing how the rival plays.",
    leadTraining: "Speeds up your squad's development.",
    leadScout: "Finds talent before your rivals do.",
    leadCosmetic: "Changes how the club looks, not the balance of the game.",
    leadCoins: "Coins to use in your career when you need them.",

    weekly: "Coins per week: {n}",
    weeklyHint: "About {m} a month.",
    endless: "Unlimited scout reports",
    endlessHint: "Each one shows {n} players up to age 23.",
    cancel: "Cancel whenever you want",
    cancelHint: "The benefits last until the end of the paid month.",
    year: "2 months free",
    yearHint: "One payment a year. Lasts until the end of the paid year.",
    medical: "Injury treatments: {n}",
    medicalHint: "Each one takes {m} weeks off a player's injury.",
    tactical: "Opponent reports: {n}",
    tacticalHint: "Form, strengths and where to attack.",
    training: "Boosted training weeks: {n}",
    trainingHint: "+{m}% development and +{r} recovery per week.",
    scout: "Scout reports: {n}",
    scoutHint: "Up to {m} young players with potential and personality revealed.",
    coins: "Coins: {n}",
    coinsHint: "Scout reports they pay for: {m}.",
    coinsBothHint: "What they pay for: scout reports ({m}) or boosted trainings ({r}).",
    cosmetic: "Exclusive look",
    cosmeticHint: "Looks only, it does not change results: {list}.",
    equals: "Worth {n} coins in the game's own trades.",
    once: "Once per account.",
    month: "a month",
    annual: "a year",
  },
  es: {
    inside: "Qué cambia en tu carrera",
    leadYear: "12 meses de pase por el precio de {n}.",
    leadMonth: "Recursos cada mes mientras el pase esté activo.",
    leadMedical: "Trae de vuelta antes a tus titulares lesionados.",
    leadTactical: "Llegas a cada partido sabiendo cómo juega el rival.",
    leadTraining: "Acelera la evolución de la plantilla.",
    leadScout: "Encuentra talentos antes que los rivales.",
    leadCosmetic: "Cambia el aspecto del club, no el equilibrio del juego.",
    leadCoins: "Monedas para usar en la carrera cuando las necesites.",

    weekly: "Monedas por semana: {n}",
    weeklyHint: "Cerca de {m} al mes.",
    endless: "Informes de ojeador sin límite",
    endlessHint: "Cada uno muestra {n} jóvenes de hasta 23 años.",
    cancel: "Cancela cuando quieras",
    cancelHint: "Los beneficios valen hasta el final del mes pagado.",
    year: "2 meses gratis",
    yearHint: "Un pago al año. Vale hasta el final del año pagado.",
    medical: "Tratamientos de lesión: {n}",
    medicalHint: "Cada uno quita {m} semanas de la lesión de un jugador.",
    tactical: "Informes del rival: {n}",
    tacticalHint: "Forma, puntos fuertes y dónde atacar.",
    training: "Semanas de entrenamiento potenciado: {n}",
    trainingHint: "+{m}% de evolución y +{r} de recuperación por semana.",
    scout: "Informes de ojeador: {n}",
    scoutHint: "Hasta {m} jóvenes con potencial y personalidad revelados.",
    coins: "Monedas: {n}",
    coinsHint: "Informes de ojeador que pagan: {m}.",
    coinsBothHint: "Lo que pagan: informes de ojeador ({m}) o entrenamientos potenciados ({r}).",
    cosmetic: "Aspecto exclusivo",
    cosmeticHint: "Solo apariencia, no altera resultados: {list}.",
    equals: "Equivale a {n} monedas en los cambios del juego.",
    once: "Una vez por cuenta.",
    month: "al mes",
    annual: "al año",
  },
};
export const productMessages = (lang: Lang) => featureMessages(lang, messages);

/** What a bundle does, in sentences: the numbers come from the wallet rules. */
export function careerValueText(value: CareerValue, lang: Lang, locale: Locale) {
  const words = productMessages(lang);
  const write = (text: string, values: Readonly<Record<string, number>>, list = "") =>
    fillMessage(text, {
      list,
      ...Object.fromEntries(
        Object.entries(values).map(([name, n]) => [name, n.toLocaleString(locale)]),
      ),
    });
  return {
    lead: write(words[value.lead], { n: value.paidMonths }),
    benefits: value.benefits.map(({ kind, values, themes }) => {
      const list = themes ? themeNames(themes, locale) : "";
      // A small bundle does not reach the price of a boosted training.
      const hint = kind === "coins" && values["r"] ? "coinsBothHint" : (`${kind}Hint` as const);
      return {
        kind,
        title: write(words[kind], values, list),
        hint: write(words[hint], values, list),
      };
    }),
    // The pass already says how many coins it brings each month.
    equals: /^lead(Year|Month)$/.test(value.lead)
      ? ""
      : write(words.equals, { n: value.coinEquivalent }),
  };
}
