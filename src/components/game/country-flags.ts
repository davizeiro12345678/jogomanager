/**
 * Flags of the countries that `Flag.tsx` does not draw by hand, on a 24 × 16 field. An emoji is
 * not an option: Windows shows it as two letters.
 */
type Mark =
  | readonly ["circle", cx: number, cy: number, r: number, fill: string]
  | readonly ["star", cx: number, cy: number, r: number, fill: string]
  | readonly ["path", d: string, fill: string];
export interface CountryFlag {
  /** Bands from left to right, or from top to bottom; `sizes` when they are not equal. */
  bands: readonly string[];
  upright?: boolean;
  sizes?: readonly number[];
  marks?: readonly Mark[];
}

const across = (...bands: string[]): CountryFlag => ({ bands });
const upright = (...bands: string[]): CountryFlag => ({ bands, upright: true });
const plus = (flag: CountryFlag, ...marks: Mark[]): CountryFlag => ({ ...flag, marks });
/** A cross whose arms meet near the hoist. */
const nordic = (field: string, cross: string, inner?: string): CountryFlag =>
  plus(
    across(field),
    ["path", "M6 0h4v6h14v4H10v6H6v-6H0V6h6z", cross],
    ...(inner ? [["path", "M7 0h2v7h15v2H9v7H7V9H0V7h7z", inner] as const] : []),
  );
/** A crescent open to the right: a disc with another one of the field over it. */
const crescent = (cx: number, cy: number, r: number, fill: string, field: string): Mark[] => [
  ["circle", cx, cy, r, fill],
  ["circle", cx + r * 0.35, cy, r * 0.8, field],
];
const UNION: Mark[] = [
  ["path", "M0 0h3L24 14v2h-3L0 2zM21 0h3v2L3 16H0v-2z", "#ffffff"],
  ["path", "M0 0l24 16h-1.8L0 1.2zM24 0v1.2L1.8 16H0z", "#c8102e"],
  ["path", "M9.5 0h5v5.5H24v5h-9.5V16h-5v-5.5H0v-5h9.5z", "#ffffff"],
  ["path", "M10.6 0h2.8v6.6H24v2.8H13.4V16h-2.8V9.4H0V6.6h10.6z", "#c8102e"],
];

export const COUNTRY_FLAGS: Readonly<Record<string, CountryFlag>> = {
  Rússia: across("#ffffff", "#0039a6", "#d52b1e"),
  Israel: plus(
    across("#ffffff"),
    ["path", "M0 1.8h24v2.4H0zM0 11.8h24v2.4H0z", "#0038b8"],
    ["path", "M12 5l2.6 4.5H9.4zM12 11L9.4 6.5h5.2z", "#0038b8"],
  ),
  Hungria: across("#ce2939", "#ffffff", "#477050"),
  Bulgária: across("#ffffff", "#00966e", "#d62612"),
  Eslováquia: plus(
    across("#ffffff", "#0b4ea2", "#ee1c25"),
    ["path", "M4 3.6h6.4v5.6q0 3-3.2 4.2Q4 12.2 4 9.2z", "#ffffff"],
    ["path", "M4.6 4.2h5.2v5q0 2.5-2.6 3.5-2.6-1-2.6-3.5z", "#ee1c25"],
    [
      "path",
      "M6.8 5h.8v1.2h1.2V7H7.6v.8H9v.8H7.6v1.6h-.8V8.6H5.4v-.8h1.4V7H5.6v-.8h1.2z",
      "#ffffff",
    ],
  ),
  Eslovênia: plus(
    across("#ffffff", "#005da4", "#ed1c24"),
    ["path", "M4.4 3h4.4v3.4q0 2-2.2 2.8-2.2-.8-2.2-2.8z", "#005da4"],
    ["path", "M4.8 7.6l1.1-1.6.7.7.7-.7 1.1 1.6-1.8 1.2z", "#ffffff"],
  ),
  Chipre: plus(
    across("#ffffff"),
    ["path", "M6.5 8.2l3-.6 3-2 4.8-1.6-2.6 2.8.4 1.4-3.6 1.2-2.8.4z", "#d57800"],
    ["path", "M7 11.2q5 3 10 0-5 1.4-10 0z", "#4e5b31"],
  ),
  Irlanda: upright("#169b62", "#ffffff", "#ff883e"),
  Finlândia: nordic("#ffffff", "#003580"),
  Islândia: nordic("#02529c", "#ffffff", "#dc1e35"),
  "Ilhas Faroé": nordic("#ffffff", "#005eb9", "#ef303e"),
  Venezuela: plus(
    across("#fcd116", "#003893", "#ce1126"),
    ...(
      [
        [7.5, 9.2],
        [9.2, 7.6],
        [11, 6.8],
        [13, 6.8],
        [14.8, 7.6],
        [16.5, 9.2],
      ] as const
    ).map(([x, y]): Mark => ["star", x, y, 0.8, "#ffffff"]),
  ),
  "Costa Rica": {
    bands: ["#002b7f", "#ffffff", "#ce1126", "#ffffff", "#002b7f"],
    sizes: [1, 1, 2, 1, 1],
  },
  Índia: plus(
    across("#ff9933", "#ffffff", "#138808"),
    ["circle", 12, 8, 2.2, "#000080"],
    ["circle", 12, 8, 1.7, "#ffffff"],
    ["circle", 12, 8, 0.6, "#000080"],
  ),
  China: plus(
    across("#de2910"),
    ["star", 4.4, 4.4, 2.6, "#ffde00"],
    ["star", 8.6, 1.8, 0.9, "#ffde00"],
    ["star", 10.2, 3.6, 0.9, "#ffde00"],
    ["star", 10.2, 5.9, 0.9, "#ffde00"],
    ["star", 8.6, 7.6, 0.9, "#ffde00"],
  ),
  Malásia: plus(
    across(...Array.from({ length: 14 }, (_, i) => (i % 2 ? "#ffffff" : "#cc0001"))),
    ["path", "M0 0h12v9.14H0z", "#010066"],
    ...crescent(4.8, 4.6, 3, "#ffcc00", "#010066"),
    ["star", 8.2, 4.6, 1.9, "#ffcc00"],
  ),
  Vietnã: plus(across("#da251d"), ["star", 12, 8.3, 4.6, "#ffff00"]),
  Argélia: plus(
    upright("#006233", "#ffffff"),
    ["path", "M14.8 5.2a4 4 0 1 0 0 5.6 3.2 3.2 0 1 1 0-5.6z", "#d21034"],
    ["star", 13.6, 8, 1.5, "#d21034"],
  ),
  Tunísia: plus(
    across("#e70013"),
    ["circle", 12, 8, 4, "#ffffff"],
    ...crescent(11.8, 8, 2.8, "#e70013", "#ffffff"),
    ["star", 13, 8, 1.4, "#e70013"],
  ),
  Gana: plus(across("#ce1126", "#fcd116", "#006b3f"), ["star", 12, 8.2, 2.8, "#000000"]),
  Quênia: plus(
    {
      bands: ["#000000", "#ffffff", "#bb0000", "#ffffff", "#006600"],
      sizes: [6, 1, 6, 1, 6],
    },
    ["path", "M12 2.6q2.6 2.4 2.6 5.4T12 13.4Q9.4 11 9.4 8T12 2.6z", "#ffffff"],
    ["path", "M12 3.4q2 2.2 2 4.6t-2 4.6Q10 10.4 10 8t2-4.6z", "#bb0000"],
  ),
  Angola: plus(
    across("#cc092f", "#000000"),
    ["path", "M13 3.4a4.6 4.6 0 1 1-4.4 7.4l.8-.6A3.7 3.7 0 1 0 13 4.4z", "#ffcb00"],
    ["star", 11.6, 6.4, 1.4, "#ffcb00"],
  ),
  "País de Gales": plus(across("#ffffff", "#00ab39"), [
    "path",
    "M4.6 7.4l2.2-1.8-.4-1.4 2.2.8 1.6 1.8 1.4-3.8 1.2 1.8 3.4-1.2-1.2 2.6 2.8.8 1.8-1.4-.4 2.4-1.6.6.2 1.8 1.4 1.6h-2.2L15.4 10l-3.2.2-1 2H9l.8-2.4-2-.6-1.8 1.8-.8-.8 1.4-1.6z",
    "#d30731",
  ]),
  Malta: upright("#ffffff", "#cf142b"),
  Letônia: { bands: ["#9e3039", "#ffffff", "#9e3039"], sizes: [2, 1, 2] },
  Lituânia: across("#fdb913", "#006a44", "#c1272d"),
  Estônia: across("#0072ce", "#000000", "#ffffff"),
  Geórgia: plus(
    across("#ffffff"),
    ["path", "M10.4 0h3.2v6.4H24v3.2H13.6V16h-3.2V9.6H0V6.4h10.4z", "#ff0000"],
    [
      "path",
      "M4.7 1.9h1v1h1v1h-1v1h-1v-1h-1v-1h1zM18.3 1.9h1v1h1v1h-1v1h-1v-1h-1v-1h1zM4.7 11.1h1v1h1v1h-1v1h-1v-1h-1v-1h1zM18.3 11.1h1v1h1v1h-1v1h-1v-1h-1v-1h1z",
      "#ff0000",
    ],
  ),
  Armênia: across("#d90012", "#0033a0", "#f2a800"),
  Azerbaijão: plus(
    across("#00b5e2", "#ef3340", "#509e2f"),
    ...crescent(11.4, 8, 2.2, "#ffffff", "#ef3340"),
    ["star", 13.8, 8, 1.2, "#ffffff"],
  ),
  Cazaquistão: plus(
    across("#00afca"),
    ["circle", 12, 6.8, 2.8, "#fec50c"],
    ["path", "M6.6 9.4q5.4 4.4 10.8 0-1.8 4-5.4 4.2Q8.4 13.4 6.6 9.4z", "#fec50c"],
  ),
  Uzbequistão: plus(
    {
      bands: ["#0099b5", "#ce1126", "#ffffff", "#ce1126", "#1eb53a"],
      sizes: [10, 1, 9, 1, 10],
    },
    ...crescent(4, 2.6, 1.8, "#ffffff", "#0099b5"),
    ["star", 7.6, 2.6, 0.8, "#ffffff"],
    ["star", 9.6, 2.6, 0.8, "#ffffff"],
  ),
  Irã: plus(across("#239f40", "#ffffff", "#da0000"), [
    "path",
    "M12 5.8q2.6 2.2 0 4.6-2.6-2.4 0-4.6zM9.8 6.6q-.8 2.6 1.4 3.6-3-.2-1.4-3.6zM14.2 6.6q.8 2.6-1.4 3.6 3-.2 1.4-3.6z",
    "#da0000",
  ]),
  Iraque: plus(across("#ce1126", "#ffffff", "#000000"), [
    "path",
    "M6 9.4V8h1.6V6.4h.8v3zM10 9.4V6.4h.8v2.2h1V7h.8v1.6h1V6.4h.8v3zM16 9.4v-3h.8v2.2H18v.8z",
    "#007a3d",
  ]),
  Jordânia: plus(
    across("#000000", "#ffffff", "#007a3d"),
    ["path", "M0 0l12 8L0 16z", "#ce1126"],
    ["star", 4, 8, 1.3, "#ffffff"],
  ),
  Kuwait: plus(across("#007a3d", "#ffffff", "#ce1126"), [
    "path",
    "M0 0l6 5.33v5.34L0 16z",
    "#000000",
  ]),
  Omã: plus(
    across("#ffffff", "#db161b", "#008000"),
    ["path", "M0 0h6.5v16H0z", "#db161b"],
    ["path", "M2 1.6l2.6 2.6-.6.6L1.4 2.2zM4.6 1.6L2 4.2l.6.6 2.6-2.6z", "#ffffff"],
  ),
  Singapura: plus(
    across("#ee2536", "#ffffff"),
    ...crescent(4.6, 4, 2.8, "#ffffff", "#ee2536"),
    ...(
      [
        [7.6, 2],
        [9.2, 3.2],
        [8.6, 5.2],
        [6.6, 5.2],
        [6, 3.2],
      ] as const
    ).map(([x, y]): Mark => ["star", x, y, 0.7, "#ffffff"]),
  ),
  "Hong Kong": plus(
    across("#de2910"),
    ...[0, 72, 144, 216, 288].map((turn): Mark => {
      const at = ((turn - 90) * Math.PI) / 180;
      return ["circle", 12 + 2.6 * Math.cos(at), 8 + 2.6 * Math.sin(at), 1.6, "#ffffff"];
    }),
    ["circle", 12, 8, 1, "#ffffff"],
  ),
  Filipinas: plus(
    across("#0038a8", "#ce1126"),
    ["path", "M0 0l12 8L0 16z", "#ffffff"],
    ["circle", 4.2, 8, 1.7, "#fcd116"],
    ["star", 1.4, 2.8, 0.8, "#fcd116"],
    ["star", 1.4, 13.2, 0.8, "#fcd116"],
    ["star", 9.6, 8, 0.8, "#fcd116"],
  ),
  "Nova Zelândia": plus(
    across("#00247d"),
    ["path", "M0 0h12v8H0z", "#00247d"],
    ["path", "M0 0h1.5L12 7v1h-1.5L0 1zM10.5 0H12v1L1.5 8H0V7z", "#ffffff"],
    ["path", "M4.7 0h2.6v2.7H12v2.6H7.3V8H4.7V5.3H0V2.7h4.7z", "#ffffff"],
    ["path", "M5.3 0h1.4v3.3H12v1.4H6.7V8H5.3V4.7H0V3.3h5.3z", "#cc142b"],
    ["star", 18, 3, 1.3, "#cc142b"],
    ["star", 15.4, 7, 1.3, "#cc142b"],
    ["star", 20.6, 6.2, 1.1, "#cc142b"],
    ["star", 18, 12.8, 1.5, "#cc142b"],
  ),
  Panamá: plus(
    across("#ffffff"),
    ["path", "M12 0h12v8H12z", "#d21034"],
    ["path", "M0 8h12v8H0z", "#005293"],
    ["star", 6, 4.2, 2, "#005293"],
    ["star", 18, 12.2, 2, "#d21034"],
  ),
  Guatemala: plus(
    upright("#4997d0", "#ffffff", "#4997d0"),
    ["circle", 12, 8, 2.2, "#448127"],
    ["circle", 12, 7.6, 1.4, "#ffffff"],
  ),
  Honduras: plus(
    across("#0073cf", "#ffffff", "#0073cf"),
    ...(
      [
        [12, 8],
        [8.4, 6.8],
        [15.6, 6.8],
        [8.4, 9.4],
        [15.6, 9.4],
      ] as const
    ).map(([x, y]): Mark => ["star", x, y, 0.9, "#0073cf"]),
  ),
  Jamaica: plus(
    across("#009b3a"),
    ["path", "M0 0l12 8L0 16zM24 0L12 8l12 8z", "#000000"],
    [
      "path",
      "M0 0h2.9L12 6.07 21.1 0H24v1.93L14.9 8 24 14.07V16h-2.9L12 9.93 2.9 16H0v-1.93L9.1 8 0 1.93z",
      "#fed100",
    ],
  ),
  "Costa do Marfim": upright("#f77f00", "#ffffff", "#009e60"),
  Senegal: plus(upright("#00853f", "#fdef42", "#e31b23"), ["star", 12, 8.2, 2.4, "#00853f"]),
  Camarões: plus(upright("#007a5e", "#ce1126", "#fcd116"), ["star", 12, 8.2, 2.2, "#fcd116"]),
  "RD Congo": plus(
    across("#007fff"),
    ["path", "M0 16v-3.6L19 0h5v3.6L5 16z", "#f7d618"],
    ["path", "M0 16v-2.2L21 0h3v2.2L3 16z", "#ce1021"],
    ["star", 4, 4.2, 2.6, "#f7d618"],
  ),
  Zâmbia: plus(
    across("#198a00"),
    ["path", "M15 6h3v10h-3z", "#de2010"],
    ["path", "M18 6h3v10h-3z", "#000000"],
    ["path", "M21 6h3v10h-3z", "#ef7d00"],
    ["path", "M15.4 2.2q2.2 0 4.1 1.4 1.9-1.4 4.1-1.4-1.6 2.4-4.1 2.6-2.5-.2-4.1-2.6z", "#ef7d00"],
  ),
  Belarus: plus(
    { bands: ["#ce1720", "#007c30"], sizes: [2, 1] },
    ["path", "M0 0h3v16H0z", "#ffffff"],
    [
      "path",
      "M1.5 1l1 1.6-1 1.6-1-1.6zM1.5 6.4l1 1.6-1 1.6-1-1.6zM1.5 11.8l1 1.6-1 1.6-1-1.6z",
      "#ce1720",
    ],
  ),
  Albânia: plus(across("#e41e20"), [
    "path",
    "M12 4.8l-1-1.6-1.6.6 1 .8-.4 1.2-3.6-1 .6 1.4-1.2.2 1 1-1 .6 1.4.6-.8 1 2.4-.4-.8 2.4 1.6-.8.8 1.8L12 14.2l1.6-1.6.8-1.8 1.6.8-.8-2.4 2.4.4-.8-1 1.4-.6-1-.6 1-1-1.2-.2.6-1.4-3.6 1-.4-1.2 1-.8-1.6-.6z",
    "#000000",
  ]),
  "Macedônia do Norte": plus(
    across("#d20000"),
    [
      "path",
      "M12 8L0 0h4zM12 8L20 0h4zM12 8L0 16h4zM12 8l8 8h4zM12 8L10.5 0h3zM12 8l-1.5 8h3zM12 8L0 6.3v3.4zM12 8l12-1.7v3.4z",
      "#ffe600",
    ],
    ["circle", 12, 8, 3, "#d20000"],
    ["circle", 12, 8, 2.4, "#ffe600"],
  ),
  "Bósnia e Herzegovina": plus(
    across("#002395"),
    ["path", "M7.6 0H20v16z", "#fecb00"],
    ...[0, 1, 2, 3, 4].map((i): Mark => ["star", 6.2 + i * 2.6, 1.6 + i * 3.4, 1.2, "#ffffff"]),
  ),
  Montenegro: plus(
    across("#d3ae3b"),
    ["path", "M1 1h22v14H1z", "#c40308"],
    [
      "path",
      "M12 5.2L10.8 3.6l-1 1 .6 1-3.4-.4 1.2 2.4-1 .4 1.6 1.4-.6 1 2.2.2L12 12.8l1.6-2.2 2.2-.2-.6-1 1.6-1.4-1-.4L17 5.2l-3.4.4.6-1-1-1z",
      "#d3ae3b",
    ],
  ),
  Andorra: plus(
    upright("#10069f", "#fedd00", "#d50032"),
    ["path", "M10.2 5h3.6v3.6q0 1.8-1.8 2.6-1.8-.8-1.8-2.6z", "#d50032"],
    ["path", "M12 5h1.8v3H12zM10.2 8H12v3.2q-1.8-.8-1.8-2.6z", "#fedd00"],
  ),
  "Irlanda do Norte": plus(across("#012169"), ...UNION),
  Kosovo: plus(
    across("#244aa5"),
    ["path", "M12 5.2l1.6 1.6 2.4.8-.8 2-1.6.6-.4 2.2-1.6-.4-1-1.6-2-1.2.8-1.6 1.8-.6z", "#d0a650"],
    ...[0, 1, 2, 3, 4, 5].map((i): Mark => [
      "star",
      6.6 + i * 2.16,
      [3.8, 2.9, 2.4, 2.4, 2.9, 3.8][i]!,
      0.9,
      "#ffffff",
    ]),
  ),
  Moldávia: plus(
    upright("#0046ae", "#ffd200", "#cc092f"),
    ["path", "M12 4l1 1.4 2-.4-.8 3 .6 2.6-2-.6L12 12l-.8-2-2 .6.6-2.6L9 5l2 .4z", "#8b5a2b"],
    ["path", "M10.9 6.2h2.2v2.2q0 1.4-1.1 1.9-1.1-.5-1.1-1.9z", "#cc092f"],
  ),
  Luxemburgo: across("#ed2939", "#ffffff", "#00a1de"),
  Gibraltar: plus({ bands: ["#ffffff", "#da000c"], sizes: [2, 1] }, [
    "path",
    "M5 10V5.4h1.2v1h1.2v-1h1.2V7h1.6V3.2h1.2v1h1.2v-1h1.2V7H15V5.4h1.2v1h1.2v-1h1.2V10z",
    "#da000c",
  ]),
  Bahrein: plus(across("#ce1126"), [
    "path",
    "M0 0h7l3 1.6-3 1.6 3 1.6-3 1.6L10 8 7 9.6l3 1.6-3 1.6 3 1.6L7 16H0z",
    "#ffffff",
  ]),
  "San Marino": plus(
    across("#ffffff", "#5eb6e4"),
    ["circle", 12, 8, 2.8, "#6aa84f"],
    ["path", "M10.2 6.2h3.6v2.2q0 1.7-1.8 2.3-1.8-.6-1.8-2.3z", "#5eb6e4"],
    ["path", "M10.6 5.4l.8-1.6.6.8.6-.8.8 1.6z", "#d4a017"],
  ),
  Tanzânia: plus(
    across("#1eb53a"),
    ["path", "M24 0v16H0z", "#00a3dd"],
    ["path", "M0 16v-5L16.5 0H24v5L7.5 16z", "#fcd116"],
    ["path", "M0 16v-3.7L18.4 0H24v3.7L5.6 16z", "#000000"],
  ),
  Quirguistão: plus(
    across("#e8112d"),
    ["star", 12, 8, 4.8, "#ffef00"],
    [
      "path",
      "M12 12.8l-1.3-3-3.2.3 2-2.5-1.8-2.6 3.1.9L12 3.2l1.2 2.7 3.1-.9-1.8 2.6 2 2.5-3.2-.3z",
      "#ffef00",
    ],
    ["circle", 12, 8, 2.2, "#e8112d"],
    ["circle", 12, 8, 1.7, "#ffef00"],
  ),
  Nicarágua: plus(
    across("#0067c6", "#ffffff", "#0067c6"),
    ["path", "M12 5.9l2.4 4.1H9.6z", "#c8a951"],
    ["path", "M12 7.1l1.4 2.3h-2.8z", "#5eb6e4"],
  ),
  Botsuana: {
    bands: ["#75aadb", "#ffffff", "#000000", "#ffffff", "#75aadb"],
    sizes: [9, 1, 4, 1, 9],
  },
};
