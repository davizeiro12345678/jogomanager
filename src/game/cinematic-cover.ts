import type { CareerState } from "./types";

// A first place in a provisional table is not a title. The season rollover
// writes the winning club and trophy, while cup wins also produce dated news.
export function recentCareerTitle(
  career: Pick<CareerState, "trophies" | "history" | "clubId" | "round" | "season" | "news">,
) {
  const { season, round, trophies, history, news, clubId } = career;
  if (round <= 1 && history.some((h) => h.season === season - 1 && h.championId === clubId)) {
    const last = trophies.at(-1);
    if (last?.season === season - 1) return last;
  }
  const notice = news.find(
    (n) =>
      n.id.startsWith("cup-win-") &&
      n.season === season &&
      n.round <= round &&
      n.round >= round - 1,
  );
  if (!notice) return undefined;
  return trophies.find((t) => t.season === season && notice.title.includes(t.name));
}

/** The photo stays meanwhile: the scene is shown only once its materials are ready. */
export const COVER_3D_TIMEOUT_MS = 12_000;

export type CareerCoverKind = "stadium" | "office" | "press" | "training" | "medical" | "trophy";

export interface CareerCoverInput {
  injuredCount: number;
  boardApproval: number;
  drillDone: boolean;
  hasNextFixture: boolean;
  recentResultsCount: number;
  titleConfirmed?: boolean;
}

export interface CareerCoverSpec {
  readonly kind: CareerCoverKind;
  readonly badge: string;
  readonly eyebrow: string;
  readonly headline: string;
  readonly ctaTo: "/pre-jogo" | "/training" | "/board" | "/coletiva" | "/squad" | "/league";
  readonly ctaLabel: string;
}

export function selectCareerCoverContext(input: CareerCoverInput): CareerCoverSpec {
  if (input.titleConfirmed) {
    return {
      kind: "trophy",
      badge: "Título confirmado",
      eyebrow: "Cerimônia da taça",
      headline: "Campanha histórica consagrada em campo",
      ctaTo: "/league",
      ctaLabel: "Ver campanha",
    };
  }
  if (input.boardApproval < 42) {
    return {
      kind: "office",
      badge: "Sala da diretoria",
      eyebrow: "Reunião de cobrança",
      headline: "Pressão alta no comando técnico antes da rodada",
      ctaTo: "/board",
      ctaLabel: "Abrir diretoria",
    };
  }
  if (input.injuredCount >= 3) {
    return {
      kind: "medical",
      badge: "Departamento médico",
      eyebrow: "Elenco em alerta",
      headline: `${input.injuredCount} atletas em recuperação pedem rotação`,
      ctaTo: "/squad",
      ctaLabel: "Gerir elenco",
    };
  }
  if (!input.drillDone && input.hasNextFixture) {
    return {
      kind: "training",
      badge: "Campo de treino",
      eyebrow: "Preparação da semana",
      headline: "Ajuste físico e tático aberto para a próxima rodada",
      ctaTo: "/training",
      ctaLabel: "Ir para o treino",
    };
  }
  if (input.recentResultsCount > 0 && !input.hasNextFixture) {
    return {
      kind: "press",
      badge: "Sala de imprensa",
      eyebrow: "Pós-temporada",
      headline: "Balanço oficial e próximos passos do clube",
      ctaTo: "/coletiva",
      ctaLabel: "Ir para coletiva",
    };
  }
  return {
    kind: "stadium",
    badge: "Dia de jogo",
    eyebrow: "Estádio do mandante",
    headline: "Tudo pronto para entrar em campo em 3D",
    ctaTo: "/pre-jogo",
    ctaLabel: "Entrar em campo",
  };
}
