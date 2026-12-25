import { useId } from "react";

import type { MyClub } from "@/lib/myClub";

const SHIRT = "M38 6 Q50 14 62 6 L78 12 L92 32 L80 40 L74 34 V72 H26 V34 L20 40 L8 32 L22 12 Z";

/** Shirt, shorts and socks as they will be worn, in the colours being chosen. */
export function KitPreview({ club, label }: { club: MyClub; label: string }) {
  const { kit } = club;
  const clip = useId();
  const at = (count: number) => Array.from({ length: count }, (_, index) => index);
  return (
    <svg viewBox="0 0 100 134" width={112} height={150} role="img" aria-label={label}>
      <clipPath id={clip}>
        <path d={SHIRT} />
      </clipPath>
      <path d={SHIRT} fill={kit.base} />
      <g clipPath={`url(#${clip})`} fill={kit.detail}>
        {kit.pattern === "stripes" &&
          at(8).map((i) => <rect key={i} x={5 + i * 12} width="6" height="76" />)}
        {kit.pattern === "hoops" &&
          at(5).map((i) => <rect key={i} y={8 + i * 14} width="100" height="7" />)}
        {kit.pattern === "sash" && <path d="M22 6 L84 64 V76 H72 L16 22 Z" />}
        {kit.pattern === "halves" && <rect x="50" width="50" height="76" />}
        {kit.pattern === "band" && <rect y="34" width="100" height="14" />}
        {kit.pattern === "sleeves" && <path d="M0 0 H26 V46 H0 Z M74 0 H100 V46 H74 Z" />}
        {kit.pattern === "pin" &&
          at(12).map((i) => <rect key={i} x={2 + i * 8} width="1.5" height="76" />)}
        {kit.pattern === "checks" &&
          at(36).map((i) =>
            (i + Math.floor(i / 9)) % 2 ? (
              <rect
                key={i}
                x={(i % 9) * 11.2}
                y={Math.floor(i / 9) * 18}
                width="11.2"
                height="18"
              />
            ) : null,
          )}
        {kit.pattern === "gradient" &&
          at(6).map((i) => (
            <rect key={i} y={12 + i * 11} width="100" height="12" opacity={(i + 1) / 7} />
          ))}
      </g>
      <path d="M28 78 H72 L76 104 H54 L50 90 L46 104 H24 Z" fill={kit.shorts} />
      <path d="M29 110 H43 V130 H29 Z M57 110 H71 V130 H57 Z" fill={kit.socks} />
      <g fill="none" stroke="currentColor" strokeOpacity="0.35">
        <path d={SHIRT} />
        <path d="M28 78 H72 L76 104 H54 L50 90 L46 104 H24 Z" />
        <path d="M29 110 H43 V130 H29 Z M57 110 H71 V130 H57 Z" />
      </g>
    </svg>
  );
}
