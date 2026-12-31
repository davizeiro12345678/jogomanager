import type { CompetitionPlayoff } from "./competition-match";

export type Position = "GK" | "DF" | "MF" | "FW";

export interface Club {
  crestUrl?: string | undefined;
  city?: string | undefined;
  country?: string | undefined;
  founded?: number | undefined;
  sourceTeamId?: string;
  id: string;
  name: string;
  short: string;
  league: string;
  primary: string;
  secondary: string;
  strength: number;
}

export interface League {
  logoUrl?: string | undefined;
  membershipSeason?: string;
  membershipSource?: string;
  catalogStatus?: "sourced" | "legacy";
  id: string;
  name: string;
  country: string;
  flag: string;
  clubs: Club[];
}

export type Personality =
  "líder" | "profissional" | "ambicioso" | "temperamental" | "caseiro" | "determinado";

export interface Player {
  /** Immutable initial skill/profile snapshot. Renames and birthdays never regenerate it. */
  developmentBase?: import("./player-development").DevelopmentBase | undefined;
  /** Explicit projection of career attrDeltas for match snapshots; never added twice. */
  developmentDelta?: import("./attributes").AttrDelta | undefined;
  detailedAttributes?: import("./attributes").DetailedAttributes | undefined;
  id: string;
  clubId: string;
  name: string;
  pos: Position;
  age: number;
  number: number;
  ovr: number;
  pace: number;
  shooting: number;
  passing: number;
  defending: number;
  physical: number;
  condition: number;
  morale: number;
  goals: number;
  assists: number;
  apps: number;
  /** salário semanal em milhares de euros */
  wage: number;
  /** valor de mercado em milhões de euros */
  value: number;
  yellows: number;
  suspended: boolean;
  injuryWeeks: number;
  /** teto de evolução (atributo oculto) */
  potential?: number | undefined;
  personality?: Personality;
  /** forma recente 0-100 */
  form?: number;
  /** anos restantes de contrato */
  contractYears?: number;
  /** cláusula de rescisão em M€ */
  releaseClause?: number;
  /** emprestado: o clube dono e a última temporada aqui */
  loan?: { clubId: string; untilSeason: number };
  /** tipo/descrição da lesão atual */
  injuryType?: string;
  /** jogador insatisfeito com tempo de jogo */
  unhappy?: boolean;
  nationality?: string;
  photo?: string;
  rosterSource?: "catalog" | "generated" | "imported" | "custom";
  sourcePlayerId?: string;
  sourceProvider?: string;
  sourceExternalId?: string;
  sourceIdentityAliases?: string[];
  birthDate?: string;
}

export type FormationKey = "4-3-3" | "4-4-2" | "3-5-2" | "4-2-3-1";

export interface Tactics {
  formation: FormationKey;
  mentality: number; // 0 = ultra defensivo, 4 = all out attack
  pressing: number; // 0..2
  width: number; // 0..2
  tempo: number; // 0..2
}

export interface Fixture {
  round: number;
  home: string;
  away: string;
  homeGoals: number | null;
  awayGoals: number | null;
  /** lances das partidas simuladas (gols, pênaltis, gols contra, expulsões) */
  events?: FixtureEvent[];
  /** Fase depois da liga ("d-b", "d-qf"...). Ausente = rodada normal; a tabela ignora jogos com fase. */
  stage?: string;
  /** Confronto da fase a que o jogo pertence. */
  tie?: string;
  /** Ida ou volta. */
  leg?: 1 | 2;
  /** Vencedor nos pênaltis, quando o confronto termina empatado. */
  pens?: "home" | "away";
}

export interface FixtureEvent {
  minute: number;
  side: "home" | "away";
  kind: "gol" | "penalti" | "gol_contra" | "vermelho";
}

export interface TableRow {
  clubId: string;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

export type TrainingFocus = "ataque" | "defesa" | "fisico" | "tecnica" | "equilibrado";

export type NewsKind =
  "resultado" | "mercado" | "lesao" | "cartao" | "sistema" | "premio" | "vestiario" | "coletiva";

export interface NewsItem {
  id: string;
  season: number;
  round: number;
  kind: NewsKind;
  title: string;
  body: string;
}

export interface Trophy {
  season: number;
  name: string;
}

export interface SeasonSummary {
  season: number;
  position: number;
  pts: number;
  w: number;
  d: number;
  l: number;
  championId: string;
}

export interface Finances {
  /** caixa em milhões de euros */
  budget: number;
  /** total de despesas na temporada, incluindo transferências e operação (M€) */
  spent: number;
  /** total de receitas na temporada (M€) */
  income: number;
}

/**
 * Distribui recursos fora da folha salarial. Os níveis são deliberadamente
 * pequenos para manter o save legível e permitem que a estratégia financeira
 * afete desenvolvimento, prevenção e receitas sem criar uma economia paralela.
 */
export interface OperatingPlan {
  academy: 0 | 1 | 2 | 3;
  medical: 0 | 1 | 2 | 3;
  scouting: 0 | 1 | 2 | 3;
  commercial: 0 | 1 | 2 | 3;
}

export type FinanceLedgerKind = "operacao" | "mercado" | "infraestrutura" | "premio";

/** Um lançamento agregado por rodada, em milhões de euros. */
export interface FinanceLedgerEntry {
  id: string;
  season: number;
  round: number;
  kind: FinanceLedgerKind;
  label: string;
  income: number;
  expense: number;
}

/** Resultado auditável de um treino, preservado em quantidade limitada no save. */
export interface TrainingReport {
  id: string;
  season: number;
  round: number;
  drillId: string;
  load: number;
  recovery: number;
  responders: string[];
}

export type StaffRole = "assistente" | "preparador" | "medico" | "olheiro";

export interface Staff {
  /** nível 1-5 por função */
  assistente: number;
  preparador: number;
  medico: number;
  olheiro: number;
}

export interface TransferOffer {
  id: string;
  playerId: string;
  clubId: string;
  /** proposta em M€ */
  amount: number;
  /** salário oferecido (k€/sem) */
  wage: number;
  season: number;
  round: number;
  expiresRound: number;
}

/** Optional commercial agreement; personal save data cannot attest an online payout. */
export interface SponsorContract {
  id: string;
  name: string;
  startsSeason: number;
  startsRound: number;
  endsSeason: number;
  endsRound: number;
  weeklyBase: number;
  winBonus: number;
  signingBonus: number;
  objectiveTop: number;
}

export interface JobOffer {
  id: string;
  clubId: string;
  leagueId: string;
  season: number;
  round: number;
  expiresRound: number;
  /** orçamento prometido (M€) */
  budget: number;
  objective: number;
}

export interface ManagerSpell {
  clubId: string;
  from: number;
  to: number | null;
  note: string;
}

export interface ScoutReport {
  id: string;
  playerId: string;
  name: string;
  clubId: string;
  pos: Position;
  ovr: number;
  potential: number;
  age: number;
  value: number;
  season: number;
}

export interface PostSeasonState {
  formatId: string;
  season: number;
  /** Classificação final de cada grupo, por id de liga. */
  groups: Record<string, TableRow[]>;
  /** Confrontos já resolvidos, de todas as fases. */
  ties: PostSeasonTie[];
  stage: string;
}

export interface PostSeasonTie extends CompetitionPlayoff {
  stage: string;
  id: string;
}

/** Regras escolhidas no jogo livre, que fica só no aparelho e nunca vale conquista, moeda ou ranking. */
export interface SandboxState {
  v: 1;
  /** Pontos somados à força do adversário. */
  rival: -12 | -6 | 0 | 6 | 12;
  /** Não ser demitido. */
  safe: boolean;
  /** Força escolhida para clubes, de 35 a 99. Vai no save porque o Worker não vê o editor. */
  strength?: Record<string, number>;
  /** Trocas de liga que esperam a próxima temporada: [clubeA, clubeB]. */
  swaps?: [string, string][];
}

export interface CareerState {
  /** New matches select their rules before the first tick; old saves omit this. */
  matchRulesRevision?: 1 | 2 | undefined;
  /** Missing version preserves the rules of an existing personal save. */
  economyRulesVersion?: 1 | 2 | undefined;
  developmentRulesVersion?: 1 | 2 | undefined;
  /** Effective OVR at season start, used to constrain only future development. */
  developmentSeasonStart?: { season: number; ratings: Record<string, number> } | undefined;
  /** Persistent local career identity, relationships and football memories. */
  world?: import("./career-world-types").CareerWorld;
  /** The club this career was founded with; it travels in the save to other devices. */
  createdClub?: import("@/lib/myClub").MyClub;
  version: 3;
  /** One-time roster/catalog migration; never refills players sold afterwards. */
  catalogRevision?: number;
  /** One-time calibration of exact, untouched built-in roster fingerprints. */
  simulationRatingRevision?: 1;
  catalogCalendarPending?: boolean;
  leagueId: string;
  clubId: string;
  managerName: string;
  season: number;
  round: number;
  tactics: Tactics;
  training: TrainingFocus;
  /** intensidade do treino: 0 leve, 1 normal, 2 intenso */
  trainingIntensity?: 0 | 1 | 2;
  /** A paid +50% multiplier for this round's tactical training; never stacks. */
  trainingUpgradeRound?: string | undefined;
  /** relatórios compactos de resposta individual aos últimos exercícios */
  trainingReports?: TrainingReport[];
  lineup: string[]; // 11 player ids
  bench: string[];
  fixtures: Fixture[];
  players: Record<string, Player>;
  results: {
    round: number;
    home: string;
    away: string;
    hg: number;
    ag: number;
  }[];
  finances: Finances;
  /** investimentos recorrentes que modulam receita, base, prevenção e scouting */
  operatingPlan?: OperatingPlan;
  /** razão agregada de receitas e despesas, idempotente por rodada */
  financeLedger?: FinanceLedgerEntry[];
  /** IDs de eventos financeiros já aplicados; sobrevive à retenção visual do ledger. */
  financeAppliedEventIds?: string[];
  /** Durable monotonic settlement cursor survives bounded ledger truncation. */
  financeSettledThrough?: { clubId: string; season: number; round: number } | undefined;
  /** satisfação da diretoria, 0-100 */
  approval: number;
  /** posição-alvo definida pela diretoria */
  objective: number;
  news: NewsItem[];
  trophies: Trophy[];
  history: SeasonSummary[];

  /* ---------------------------------------------------------- v3 */
  /** aprovação da torcida 0-100 */
  fanApproval: number;
  /** pressão da diretoria 0-100 (100 = demissão iminente) */
  pressure: number;
  staff: Staff;
  /** receita de patrocínio por rodada (M€) */
  sponsor: number;
  sponsorContract?: SponsorContract;
  /** preço médio do ingresso (€) */
  ticketPrice: number;
  /** capacidade do estádio */
  capacity: number;
  /** níveis de melhoria do estádio comprados com moedas (0-5) */
  stadiumUpgrades?: number;
  /** sequência atual: positivo = vitórias, negativo = derrotas */
  streak: number;
  offers: TransferOffer[];
  jobOffers: JobOffer[];
  scoutReports: ScoutReport[];
  managerHistory: ManagerSpell[];
  /** verdadeiro quando o treinador foi demitido e aguarda novo clube */
  sacked: boolean;
  /** copas nacionais e continentais da temporada */
  cups?: CupState[];
  /** Ano e classificação pertencem apenas a este save pessoal; não atestam conquistas. */
  calendarYear?: number;
  competitionHistory?: CompetitionSeasonRecord[];
  qualifications?: CompetitionQualification[];
  regionalLeagueId?: string;

  /* ---------------------------------------------------------- v4 */
  /** histórico partida a partida (gols, assistências e minutos por jogo) */
  matchLog?: MatchLogEntry[];

  /* ---------------------------------------------------------- v5 */
  /** perfil completo do treinador criado no início do jogo */
  manager?: ManagerProfile;
  /** ids de jogadores reais já contratados (não voltam ao mercado) */
  transferredIn?: string[];
  /** cutscenes já exibidas */
  seenScenes?: string[];
  /** cena de história da semana passada (o sorteio nunca repete em sequência) */
  lastStoryScene?: string;

  /* ---------------------------------------------------------- v6 */
  /** ids das conquistas já desbloqueadas */
  achievements?: string[];
  /** data (ISO) em que cada conquista foi desbloqueada */
  achievementsUnlockedAt?: Record<string, string>;

  /* ---------------------------------------------------------- v7 */
  /** composição das divisões nesta campanha (acesso e rebaixamento) */
  leagueClubs?: Record<string, string[]>;
  /** Mata-mata depois da fase de liga, em andamento. Ausente = a temporada fecha na última rodada. */
  postSeason?: PostSeasonState;
  /** Só em saves de jogo livre. A presença do campo é a marca; nunca é removido. */
  sandbox?: SandboxState;
  /** vagas de acesso/rebaixamento escolhidas pelo jogador */
  pyramidSlots?: number;
  /** marcos permanentes da carreira */
  records?: CareerRecords;
  /** Fim do impulso de treino semanal (ISO). Só vale na carreira individual. */
  boostUntil?: string;
  /** Evolução acumulada dos 46 atributos, por jogador. */
  attrDeltas?: Record<string, Partial<Record<string, number>>>;

  /* ---------------------------------------------------------- v8 */
  /** exercício tático já feito em cada rodada, na chave "temporada-rodada" */
  drillsByRound?: Record<string, string>;
  /** amistosos disputados fora do calendário oficial */
  friendlies?: {
    season: number;
    round: number;
    opponentId: string;
    hg: number;
    ag: number;
  }[];

  /* ---------------------------------------------------------- v9 (vestiário) */
  /** promessas de minutos feitas a jogadores (cobradas no advanceRound) */
  promises?: ManagerPromise[];
  /** jogadores com promessa quebrada (magoados) */
  brokenPromises?: string[];
  /** jogadores que tiveram oferta recusada (queriam sair) */
  rejectedOffers?: string[];
  /** última rodada em que deu coletiva (1 por rodada) */
  pressRound?: number | undefined;
}

/** Promessa de titularidade: X jogos como titular até a rodada-limite. */
export interface ManagerPromise {
  pid: string;
  starts: number;
  target: number;
  untilRound: number;
}

export interface CareerRecords {
  /** maior valor pago em uma contratação (M€) */
  biggestSigning?: number;
  /** acessos conquistados */
  promotions?: number;
  /** rebaixamentos sofridos */
  relegations?: number;
}

export type ManagerPersonality = "calmo" | "motivador" | "durao" | "tatico" | "jovem";

export interface ManagerLook {
  /** 0-5 tom de pele */
  skin: number;
  /** 0-6 estilo de cabelo */
  hair: number;
  hairColor: string;
  /** 0-4 estilo de barba */
  beard: number;
  /** 0-2 roupa: terno, agasalho, casual */
  outfit: number;
}

export interface ManagerAttributes {
  attack: number;
  defense: number;
  market: number;
  squad: number;
  media: number;
}

export interface ManagerProfile {
  name: string;
  /** id da liga usada como país de origem */
  country: string;
  age: number;
  /** clube do coração */
  favClub: string;
  look: ManagerLook;
  personality: ManagerPersonality;
  /** reputação inicial 1-5 */
  reputation: number;
  attrs: ManagerAttributes;
  /** aprovação inicial escolhida/derivada 0-100 */
  approval: number;
}

/** Uma linha do histórico por partida do clube do usuário. */
export interface MatchLogEntry {
  season: number;
  round: number;
  /** Clube do treinador neste resultado; opcional apenas em saves antigos. */
  clubId?: string;
  /** competição da partida */
  comp: string;
  opponentId: string;
  home: boolean;
  gf: number;
  ga: number;
  players: {
    pid: string;
    goals: number;
    assists: number;
    minutes: number;
    rating: number;
  }[];
}

export interface CupTie {
  /** fase: 0 oitavas, 1 quartas, 2 semi, 3 final */
  round: number;
  home: string;
  away: string;
  hg: number | null;
  ag: number | null;
  /** placar da disputa de pênaltis, quando houve (ex.: "4x3") */
  pens?: string;
}

export interface CupGroupMatch {
  /** rodada da fase de grupos (0, 1, 2) */
  round: number;
  home: string;
  away: string;
  hg: number | null;
  ag: number | null;
}

export interface CupGroup {
  /** rótulo do grupo: A, B, C... */
  label: string;
  clubIds: string[];
  matches: CupGroupMatch[];
}

/** Fase de uma copa com entrada escalonada: quem entra nela, quantos clubes e em quantos jogos. */
export interface CupPhase {
  enter: "state-low" | "state" | "champions" | "serieA" | null;
  size: number;
  legs: 1 | 2;
}

export interface CupState {
  /** Ausente = copa de chave única, como nos saves antigos. */
  phases?: CupPhase[];
  id:
    | "national"
    | "continental"
    | "continental_secondary"
    | "conference"
    | "regional"
    | "regional_path"
    | "intercontinental"
    | "club_world_cup";
  competitionId?: string;
  /** Inscrição decorrente de classificação; false distingue ausência de vaga de eliminação. */
  entered?: boolean;
  formatNote?: string;
  automaticEntrants?: string[];
  intercontinentalChampions?: Partial<
    Record<"UEFA" | "CONMEBOL" | "CONCACAF" | "CAF" | "AFC" | "OFC", string>
  >;
  finalists?: string[];
  name: string;
  stage: number;
  ties: CupTie[];
  /** o clube do usuário já foi eliminado */
  out: boolean;
  winner: string | null;
  /** a cada quantas rodadas de liga acontece uma fase */
  everyRounds: number;
  /** fase de grupos (só em torneios que a usam; ausente = mata-mata direto) */
  groups?: CupGroup[];
  /** próxima rodada da fase de grupos; ausente ou >= 3 significa fase concluída */
  groupRound?: number;
}

export interface CompetitionQualification {
  clubId: string;
  competitionId: string;
  name: string;
  season: number;
  phase: "principal" | "preliminar";
  reason: string;
}

export interface CompetitionSeasonRecord {
  season: number;
  year: number;
  champions: Record<string, string>;
  continentalPoints: Record<string, number>;
  /** Apenas divisões do país da carreira; as demais tabelas são consumidas no fechamento. */
  tables: Record<string, TableRow[]>;
  playoffs?: {
    home: string;
    away: string;
    winner: string;
    first: { hg: number; ag: number };
    second: { hg: number; ag: number };
    penalties: boolean;
  }[];
}

export interface MatchEventLog {
  minute: number;
  type:
    | "goal"
    | "shot"
    | "save"
    | "foul"
    | "sub"
    | "kickoff"
    | "halftime"
    | "fulltime"
    | "chance"
    | "yellow"
    | "red"
    | "corner"
    | "offside"
    | "penalty"
    | "freekick"
    | "injury"
    | "post"
    | "talk"
    | "crowd"
    | "shootout";
  side: "home" | "away" | "neutral";
  text: string;
  /** Where the ball met the frame, on "post" events from contact revision 10. */
  contact?: { part: "post" | "bar"; z: number; height: number };
}
