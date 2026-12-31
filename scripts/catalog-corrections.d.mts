type Row = [id: string, name?: string | null, source?: string | null];
export function parseClubs(text: string): string[][];
export function writeClubs(rows: readonly (readonly (string | null | undefined)[])[]): string;
export function correctClubs(
  leagueId: string,
  rows: readonly (readonly (string | null | undefined)[])[],
  isNamed: (id: string) => boolean,
): Row[];
