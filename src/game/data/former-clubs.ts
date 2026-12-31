import type { Club } from "../types";
import { shortName } from "./imported-leagues";

/**
 * Clubs that a correction took out of the only list they were in. Nobody can choose them any
 * more, but a career that already has them (even as the manager's club) must still find them.
 */
const FORMER: readonly [league: string, sourceTeamId: string, name: string, strength: number][] = [
  ["cod", "148177", "Bukavu Dawa", 62],
  ["cod", "141052", "Dcmp Imana", 62],
  ["cod", "141048", "Groupe Bazano", 62],
  ["cod", "153678", "Martin Pêcheur", 62],
  ["cod", "141055", "Oc Renaissance Du Congo", 62],
  ["cod", "153672", "Tshikas", 62],
  ["cod", "153669", "Tshinkunku", 62],
  ["cod", "148182", "Us Panda B52", 62],
];

export const FORMER_CLUBS: readonly Club[] = FORMER.map(
  ([league, sourceTeamId, name, strength]) => ({
    id: `${league}_${sourceTeamId}`,
    name,
    short: shortName(name),
    primary: "#1f4fa0",
    secondary: "#ffffff",
    strength,
    league,
    sourceTeamId,
  }),
);
