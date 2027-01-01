/**
 * The 27 state federations: places in Série D and in the Copa do Brasil by the CBF ranking of
 * federations (RNF 2026 and 2027 give the same places). From north to south, the order the
 * CBF groups of 2026 follow.
 * https://stcbfsiteprdimgbrs.blob.core.windows.net/img-site/cdn/RNF_Ranking_Nacional_das_Federacoes_2026_30b87e87a3.pdf
 */
export interface Federation {
  uf: string;
  /** The state championship; it may not be in the catalogue yet. */
  leagueId: string;
  serieD: number;
  cup: number;
  /** Clubs of the first three divisions in 2026. Those of Série D carry the state in serie-d.ts. */
  clubs: readonly string[];
}
const row = (
  uf: string,
  leagueId: string,
  serieD: number,
  cup: number,
  clubs = "",
): Federation => ({
  uf,
  leagueId,
  serieD,
  cup,
  clubs: clubs ? clubs.split(" ") : [],
});

export const FEDERATIONS: readonly Federation[] = [
  row("AM", "x5679", 2, 4, "ama"),
  row("RR", "x5772", 2, 3),
  row("AC", "x5676", 2, 3),
  row("RO", "x5771", 2, 3),
  row("DF", "x5685", 2, 3),
  row("MT", "x5762", 2, 4, "x5762_136831"),
  row("GO", "x5760", 3, 4, "ath_go gao vnv bra3_ana"),
  row("MS", "x5774", 2, 3),
  row("TO", "x5775", 2, 3),
  row("AP", "x5678", 2, 3),
  row("PA", "x5764", 2, 4, "rem pay"),
  row("MA", "x5761", 2, 3, "bra3_147314"),
  row("PI", "x5769", 2, 3),
  row("CE", "x5689", 3, 4, "cea for bra3_flo"),
  row("RN", "x5770", 2, 3),
  row("PB", "x5765", 2, 3, "bra3_bot_pb"),
  row("PE", "x5768", 2, 4, "bra2_nau spt bra3_134735"),
  row("AL", "x5677", 2, 4, "crb"),
  row("SE", "x5773", 2, 3, "bra3_con x5773_142254"),
  row("BA", "x5684", 3, 4, "bah vit"),
  row("ES", "x5686", 2, 3),
  row("MG", "x5763", 3, 5, "mgo cru bra2_134742 ath_ba"),
  row("RJ", "x5688", 3, 6, "bot fla flu vas bra3_vol"),
  row(
    "SP",
    "x5767",
    4,
    6,
    "bra_134736 cor mir pal san sao bra2_bot nov bra2_134290 bra3_sao_ber bra3_fer bra3_135886 bra3_142245 bra3_ita",
  ),
  row("PR", "x5766", 3, 5, "ath cor_pr bra3_lon x5766_136829 x5766_147148"),
  row("SC", "x5687", 3, 4, "cha avai cri bra3_148201 bra3_bra bra3_fig"),
  row("RS", "x5691", 3, 5, "gre int juv bra3_cax bra3_ypi"),
];
