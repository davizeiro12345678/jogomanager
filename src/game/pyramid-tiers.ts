/**
 * Which leagues are linked, from the first division down. Apart from the exchanges in
 * `pyramid.ts` because the league picker, in light pages, only needs the order.
 */
import { LEAGUES } from "./data/leagues";
import { SERIE_D_IDS } from "./data/serie-d";

// Somente campeonatos masculinos de liga. Estaduais, competições históricas,
// femininas e ligas sem uma divisão parceira permanecem independentes.
export const TIERS: string[][][] = [
  [["bra"], ["bra2"], ["bra3"], SERIE_D_IDS],
  [
    ["eng"],
    ["eng2"],
    ["x4396"],
    ["x4397"],
    ["x4590"],
    ["y4681", "y4682"],
    ["y4646", "y4647", "y4648", "y5324"],
    ["y5325", "y5326", "y5225", "y5226", "y5227", "y5228", "y5327", "y5328"],
  ],
  [
    ["esp"],
    ["esp2"],
    ["x5086", "y5088"],
    ["x5087", "y5089", "y5090", "y5091", "y5092"],
    [
      "y5538",
      "y5539",
      "y5540",
      "y5541",
      "y5542",
      "y5543",
      "y5544",
      "y5545",
      "y5546",
      "y5547",
      "y5548",
      "y5549",
      "y5550",
      "y5551",
      "y5552",
      "y5553",
      "y5554",
      "y5555",
    ],
  ],
  [
    ["ita"],
    ["ita2"],
    ["y5340", "y5339", "x4398"],
    ["y4786", "y4778", "y4779", "x4645", "y4780", "y4782", "y4783", "y4784", "y4785"],
  ],
  [
    ["ger"],
    ["ger2"],
    ["x4639"],
    ["x4695", "x4746", "y4747", "y4748", "y4749"],
    [
      "y5891",
      "y5892",
      "y5893",
      "y5894",
      "y5895",
      "y5896",
      "y5897",
      "y5898",
      "y5899",
      "y5900",
      "y5901",
      "y5902",
      "y5903",
      "y5904",
    ],
  ],
  [
    ["fra"],
    ["fra2"],
    ["x4637"],
    ["x5320", "y5321", "y5322"],
    ["y5777", "y5778", "y5779", "y5780", "y5781", "y5782", "y5783", "y5784"],
  ],
  [["por"], ["por2"], ["x5216"], ["x5745", "y5746", "y5747", "y5748"]],
  [["arg"], ["arg2", "y4616a"], ["x5215", "y5523a", "y5523b", "y5523c", "y5523d"]],
  [["sco"], ["sco2"], ["x4669"], ["x4670"], ["y5095", "y5918a", "y5918b"]],
  [["tur"], ["tur2"], ["w205a", "w205b"], ["x5868", "x5869", "y5870"]],
  [["pol"], ["x4661"], ["x5709"], ["y5798", "y5799", "y5800", "y5801"]],
  [["jpn"], ["x4824"], ["x4967"]],
  [["sui"], ["x4713"], ["x5319"], ["w599", "w600", "w601"]],
  [["chi"], ["chi2"], ["x5481"]],
  [["hrv"], ["x4952"], ["x5910"]],
  [["cze"], ["x4954"], ["x5878", "y5879", "y5880"]],
  [["rou"], ["x4665"], ["x5821", "y5822", "y5823", "y5824", "y5825", "y5826", "y5827", "y5828"]],
  [["rus"], ["x4666"], ["x5217", "y5218", "y5219", "y5220"]],
  [["fin"], ["x5474"], ["x4963"]],
  [["isl"], ["x4906"], ["x5885"]],
  [["chn"], ["x4628"], ["x5310"]],
  [["ned"], ["ned2"], ["y5098"], ["y5223a", "y5223b"]],
  [["bel"], ["x4623"]],
  [
    ["gre"],
    ["x4640"],
    ["y5842", "y5843", "y5844", "y5845", "y5846", "y5847", "w582", "w583", "w693", "w694"],
  ],
  [["aut"], ["x4796"], ["y5316", "y5317", "w1239", "w1238"]],
  [["den"], ["x4683"], ["x4632"], ["y5222"]],
  [["nor"], ["x4457"], ["y5758", "y5759"]],
  [["swe"], ["x4403"], ["w563", "y4845"]],
  [["ukr"], ["x4677"]],
  [["col"], ["col2"]],
  [["uru"], ["uru2"]],
  [["srb"], ["x5074"]],
  [["per"], ["x5073"]],
  [["ecu"], ["x4957"]],
  [["mar"], ["x4657"]],
  [["isr"], ["x4966"]],
  [["hun"], ["x4965"], ["y5864", "y5865", "y5866", "y5867"]],
  [["bul"], ["x4913"], ["w175", "w176", "w177", "w178"]],
  [["svk"], ["x5314"], ["w644", "w646", "w645"]],
  [["svn"], ["x5313"], ["w794", "w795"]],
  [["irl"], ["x4757"]],
  [["ven"], ["x5659"]],
  [["ind"], ["x4797"], ["x4821"]],
  [["mas"], ["x4789"]],
  [["vie"], ["x5214"]],
  [["irn"], ["x4741"]],
  [["kor"], ["y4822"], ["y5639"], ["y5913"]],
  [["bol"], ["y4910"]],
  [["est"], ["x4958"], ["y5837"]],
  [["wal"], ["y5315a", "y5315b"]],
  [["bih"], ["y4911", "y4912"]],
  [["geo"], ["y4973"], ["y5839"]],
  [["aze"], ["w418"]],
  [["alb"], ["y4907"]],
  [["mkd"], ["y5907"]],
  [["mne"], ["y5385"]],
  [["lva"], ["y5527"]],
  [["ltu"], ["y5656"]],
  [["kaz"], ["y5652"]],
  [["uzb"], ["w1075"]],
  [["blr"], ["y4812"]],
  [["x4635"], ["y4961"]],
  [["cyp"], ["w319"]],
  [["mlt"], ["y5874"]],
  [["egy"], ["w887"]],
  [["cmr"], ["w813"]],
  [["rsa"], ["w289"]],
  [["sau"], ["w308"]],
  [["uae"], ["w303"]],
  [["qat"], ["w306"]],
  [["tha"], ["y4744"]],
  [["par"], ["y4900"]],
  [["y4659"], ["w407"]],
  [["y4655"], ["w395"]],
];

type League = (typeof LEAGUES)[number];
let linked: { size: number; last: League | undefined; chains: string[][][] } | undefined;
/**
 * The links of every country, only with leagues that are loaded. Leagues can arrive after
 * the first question (the pack of new leagues, the database), so this follows the list.
 */
function chains(): string[][][] {
  const size = LEAGUES.length;
  const last = LEAGUES[size - 1];
  if (!linked || linked.size !== size || linked.last !== last) {
    const known = new Set(LEAGUES.map((l) => l.id));
    linked = {
      size,
      last,
      // Without the pack of new leagues the levels around a missing one stay linked, as before.
      chains: TIERS.map((tiers) =>
        tiers.map((tier) => tier.filter((id) => known.has(id))).filter((tier) => tier.length),
      ),
    };
  }
  return linked.chains;
}
export function pyramidTiers(leagueId: string): string[][] | undefined {
  return chains().find((tiers) => tiers.some((tier) => tier.includes(leagueId)));
}
