export const MATCH_EXECUTION_REVISION = 2 as const;
export type MatchRulesRevision = 1 | 2;
export type ContactPhysicsRevision = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export function validMatchRulesRevision(value: unknown): value is MatchRulesRevision {
  return value === 1 || value === 2;
}

export function validContactPhysicsRevision(value: unknown): value is ContactPhysicsRevision {
  return (
    value === 2 ||
    value === 3 ||
    value === 4 ||
    value === 5 ||
    value === 6 ||
    value === 7 ||
    value === 8 ||
    value === 9 ||
    value === 10
  );
}

export interface MatchExecutionContract {
  revision: typeof MATCH_EXECUTION_REVISION;
  physics: "compat" | "rapier";
  perception: "compat" | "wasm";
  /** Omission preserves the original seeded rules and existing replay contracts. */
  rulesRevision?: MatchRulesRevision | undefined;
  /** Opt-in physical contact model; omission preserves historical replays. */
  contactPhysicsRevision?: ContactPhysicsRevision | undefined;
}
export function validExecutionContract(value: unknown): value is MatchExecutionContract {
  if (!value || typeof value !== "object") return false;
  const contract = value as Record<string, unknown>;
  return (
    contract["revision"] === MATCH_EXECUTION_REVISION &&
    (contract["rulesRevision"] === undefined ||
      validMatchRulesRevision(contract["rulesRevision"])) &&
    (contract["contactPhysicsRevision"] === undefined ||
      validContactPhysicsRevision(contract["contactPhysicsRevision"])) &&
    (contract["physics"] === "compat" || contract["physics"] === "rapier") &&
    (contract["perception"] === "compat" || contract["perception"] === "wasm")
  );
}
