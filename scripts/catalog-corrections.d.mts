type Row = [id: string, name?: string | null, source?: string | null];
export function parseClubs(text: string, leagueId: string): string[][];
export function writeClubs(
  rows: readonly (readonly (string | null | undefined)[])[],
  leagueId: string,
): string;
export const CORRECTED_LEAGUES: string[];
export function correctOrigin(
  leagueId: string,
  record: { source: string; season: string },
): { source: string; season: string };
export function correctName(leagueId: string, name?: string): string | undefined;
export function correctClubs(
  leagueId: string,
  rows: readonly (readonly (string | null | undefined)[])[],
  isNamed: (id: string) => boolean,
): Row[];
