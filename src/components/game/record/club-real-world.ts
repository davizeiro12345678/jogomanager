import { useQuery } from "@tanstack/react-query";

import { getClubDatabaseProfile } from "@/lib/club-database.functions";
import { getClubReal } from "@/lib/real-football.functions";

/**
 * A request that never answers would keep its waiting words on the page for
 * good. It gives up after this, tries once more, and then says it failed.
 */
const PATIENCE = 10_000;
const attempt = { retry: 1, retryDelay: 1_000 } as const;

/** Coach, absences and moves of the real club. */
export const useRealClub = (name: string) =>
  useQuery({
    queryKey: ["club-real", name],
    queryFn: () => getClubReal({ data: { name }, signal: AbortSignal.timeout(PATIENCE) }),
    staleTime: 30 * 60_000,
    ...attempt,
  });

/** Today's players and results of the real club. */
export const useClubDatabase = (clubId: string) =>
  useQuery({
    queryKey: ["club-database", clubId],
    queryFn: () =>
      getClubDatabaseProfile({ data: { clubId }, signal: AbortSignal.timeout(PATIENCE) }),
    staleTime: 5 * 60_000,
    ...attempt,
  });
