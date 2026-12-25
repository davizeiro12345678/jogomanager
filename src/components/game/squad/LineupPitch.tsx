import type { CSSProperties, ReactNode } from "react";

import { FORMATIONS } from "@/game/formations";
import type { FormationKey, Player } from "@/game/types";
import { pitchPlaces } from "./pitch-places";
import "./pitch.css";

export interface Shirt {
  /** `warn` and `bad` colour the shirt; `note` says the same in words. */
  state: "ok" | "warn" | "bad";
  mark: ReactNode;
  note: string;
}

/** The starters in their places. The page says what a press means. */
export function LineupPitch({
  formation,
  label,
  starters,
  shirt,
  pressed,
  onPress,
  onDrop,
  locked,
}: {
  formation: FormationKey;
  label: string;
  starters: readonly (Player | undefined)[];
  shirt: (player: Player, index: number) => Shirt;
  pressed: number | null;
  onPress: (index: number) => void;
  /** Given, a shirt can also be dragged over another one. */
  onDrop?: (from: number, to: number) => void;
  locked?: boolean;
}) {
  return (
    <ul className="squad-pitch" aria-label={label}>
      {pitchPlaces(FORMATIONS[formation]).map((place, index) => {
        const player = starters[index];
        if (!player) return null;
        const { state, mark, note } = shirt(player, index);
        return (
          <li
            // The place on the pitch stays; who stands there changes.
            key={index}
            style={
              {
                top: `${place.top}%`,
                "--side": place.side,
                "--beside": place.beside,
                "--below": place.below,
              } as CSSProperties
            }
          >
            <button
              type="button"
              aria-pressed={pressed === index}
              aria-disabled={locked || undefined}
              data-state={state}
              onClick={() => onPress(index)}
              {...(onDrop
                ? {
                    draggable: !locked,
                    onDragStart: (event) => event.dataTransfer.setData("text/plain", String(index)),
                    onDragOver: (event) => event.preventDefault(),
                    onDrop: (event) => {
                      event.preventDefault();
                      const from = Number.parseInt(event.dataTransfer.getData("text/plain"), 10);
                      if (from >= 0) onDrop(from, index);
                    },
                  }
                : {})}
            >
              <span className="squad-shirt" aria-hidden="true">
                {mark}
              </span>
              <span className="squad-shirt-name" aria-hidden="true">
                {player.name.split(" ").at(-1)}
              </span>
              <span className="sr-only">
                {player.name}
                {note ? `, ${note}` : ""}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
