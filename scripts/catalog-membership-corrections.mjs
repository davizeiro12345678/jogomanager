/**
 * Leagues whose club list the collected source gets wrong, checked on 2026-12-31. `remove` and
 * `add` change the source's rows; `season` and `source` replace the record's when the list now
 * comes from somewhere else. A club the game already has keeps its id, whichever league it was in.
 */
const wiki = (lang, page) => `https://${lang}.wikipedia.org/wiki/${page}`;

export const MEMBERSHIP_CORRECTIONS = {
  // Politehnica Iași is not among the 22 of the federation's calendar.
  x4665: { size: 22, remove: ["x4665_138194"] },
  // https://hfv.de/wp-content/uploads/2026/07/26-07-16-Staffeleinteilung-Liga-26-27.pdf
  y5895: {
    size: 18,
    add: [
      ["y5895_etsvhamburg", "ETSV Hamburg"],
      ["y5895_buchholz", "TSV Buchholz 08"],
    ],
  },
  // https://hns.family/files/documents/33165/27.pdf
  x5910: {
    size: 16,
    add: [
      ["x5910_zagora", "Zagora"],
      ["x5910_koprivnica", "Koprivnica"],
    ],
  },
  // The FFF moved this club up a level after publishing the groups:
  // https://fff.fr/article/17198-l-uf-touraine-integree-au-championnat.html
  y5322: { size: 17, add: [["y5784_unionfootdetouraine", "Union Foot de Touraine"]] },
  y5784: { size: 13, remove: ["y5784_unionfootdetouraine"] },
  // Not Sporting de Cabinda, which the game knows as `ang_cab`.
  ang: { size: 16, add: [["ang_fccabinda", "FC de Cabinda"]] },
  kwt: {
    size: 12,
    source: wiki("en", "2026%E2%80%9327_Kuwaiti_Premier_League"),
    add: [
      ["kwt_sahel", "Al-Sahel"],
      ["kwt_sulaibikhat", "Al-Sulaibikhat"],
    ],
  },
  cmr: {
    size: 14,
    season: "2026-2027",
    source: wiki("fr", "Championnat_du_Cameroun_de_football_2026-2027"),
    add: [
      ["cmr_col"],
      ["cmr_dyn"],
      ["cmr_unisport", "Unisport de Bafang"],
      ["cmr_coton"],
      ["cmr_can"],
      ["cmr_panthere", "Panthère du Ndé"],
      ["cmr_pwd"],
      ["cmr_vic"],
      ["cmr_gazelle", "Gazelle FA"],
      ["cmr_str"],
      ["cmr_moungo", "Aigle Royal du Moungo"],
      ["cmr_menoua", "Aigle Royal de la Menoua"],
      ["cmr_abong", "US Abong-Mbang"],
      ["cmr_apejes"],
    ],
  },
  cod: {
    size: 26,
    season: "2026-2027",
    source: wiki(
      "fr",
      "Championnat_de_r%C3%A9publique_d%C3%A9mocratique_du_Congo_de_football_2026-2027",
    ),
    remove: [
      "cod_148177",
      "cod_141052",
      "cod_141048",
      "cod_153678",
      "cod_153672",
      "cod_153669",
      "cod_148182",
      // The same club as `cod_154007`.
      "cod_141055",
    ],
    add: [
      ["cod_butras", "Butras"],
      ["cod_etoileducongo", "Étoile du Congo"],
      ["cod_novakin", "Novakin"],
    ],
  },
  y4910: { size: 24, add: [["y4910_libertad", "Libertad FC (Pando)"]] },
  // The Premier League of 2022 ended; this is the second level now.
  x4789: {
    size: 14,
    season: "2026-2027",
    source: wiki("en", "2026%E2%80%9327_Malaysia_A1_Semi-Pro_League"),
    remove: [
      "x4789_140800",
      "x4789_139328",
      "x4789_139326",
      "x4789_139339",
      "x4789_139340",
      "x4789_139344",
    ],
    add: [
      ["x4789_aakunisel", "AAK-UNISEL"],
      ["x4789_armedforces", "Armed Forces"],
      ["x4789_immigration2", "Immigration II"],
      ["x4789_bungaraya", "Bunga Raya"],
      ["mas_kdh", "Kedah FA"],
      ["x4789_kelantancity", "Kelantan City"],
      ["x4789_university", "Malaysian University"],
      ["x4789_manjungcity", "Manjung City"],
      ["x4789_negerisembilan2", "Negeri Sembilan II"],
      ["mas_per", "Perak FA"],
      ["x4789_umdamansara", "UM-Damansara United"],
      ["x4789_usm", "USM"],
    ],
  },
  // Second and third levels of India, together: two clubs change places between them.
  x4797: {
    size: 11,
    season: "2026-2027",
    source: wiki("en", "2026%E2%80%9327_Indian_Football_League"),
    remove: ["x4797_139431", "x4797_151728", "x4797_149413"],
    add: [
      ["x4797_nagaland", "Nagaland United"],
      ["x4797_samaleswari", "Samaleswari"],
      ["x4821_139813", "Bengaluru United", "139813"],
    ],
  },
  x4821: {
    size: 9,
    season: "2026-2027",
    source: wiki("en", "2026%E2%80%9327_I-League_2"),
    remove: ["x4821_139813", "x4821_149415", "x4821_139434"],
    add: [
      ["x4797_149413", "Namdhari", "149413"],
      ["x4821_banaras", "Banaras Baghpat"],
      ["x4821_raengdai", "Raengdai"],
    ],
  },
};
