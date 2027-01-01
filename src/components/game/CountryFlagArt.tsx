import type { ReactNode } from "react";

import { COUNTRY_FLAGS } from "./country-flags";

const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const size = i % 2 ? r * 0.4 : r;
    const turn = (i * Math.PI) / 5 - Math.PI / 2;
    return `${(cx + size * Math.cos(turn)).toFixed(2)},${(cy + size * Math.sin(turn)).toFixed(2)}`;
  }).join(" ");

/** The inside of a flag, for the 24 × 16 drawing of `Flag.tsx`. */
export default function CountryFlagArt({
  country,
  fallback,
}: {
  country: string;
  fallback: ReactNode;
}) {
  const flag = COUNTRY_FLAGS[country];
  if (!flag) return fallback;
  const sizes = flag.sizes ?? flag.bands.map(() => 1);
  const total = sizes.reduce((sum, size) => sum + size, 0);
  const length = flag.upright ? 24 : 16;
  const bands = flag.bands.map((fill, i) => {
    const at = (sizes.slice(0, i).reduce((sum, size) => sum + size, 0) / total) * length;
    // Each band goes on to the end, so no line of the field shows between two of them.
    return flag.upright ? (
      <rect key={i} x={at} width={24 - at} height="16" fill={fill} />
    ) : (
      <rect key={i} y={at} width="24" height={16 - at} fill={fill} />
    );
  });
  const marks = flag.marks?.map((mark, i) => {
    if (mark[0] === "path") return <path key={i} d={mark[1]} fill={mark[2]} />;
    const [kind, cx, cy, r, fill] = mark;
    return kind === "circle" ? (
      <circle key={i} cx={cx} cy={cy} r={r} fill={fill} />
    ) : (
      <polygon key={i} points={star(cx, cy, r)} fill={fill} />
    );
  });
  return (
    <>
      {bands}
      {marks}
    </>
  );
}
