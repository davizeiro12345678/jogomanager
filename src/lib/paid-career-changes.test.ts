import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CareerState } from "@/game/types";
import { PaidCareerChanges } from "./paid-career-changes";

const career = (over: Partial<CareerState> = {}) =>
  ({ leagueId: "bra", clubId: "fla", managerName: "Ana", round: 1, ...over }) as CareerState;
const boost = (c: CareerState): CareerState => ({ ...c, boostUntil: "paid" });

describe("paid career changes", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("waits for an earlier save and applies the effect to the newer career", async () => {
    const changes = new PaidCareerChanges();
    const save = vi.fn(() => true);
    changes.sync(null, save);
    const accepted = changes.apply(career(), boost);
    expect(save).not.toHaveBeenCalled();
    changes.sync(career({ lineup: ["swapped"] }), save);
    await expect(accepted).resolves.toBe(true);
    expect(save).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ lineup: ["swapped"], boostUntil: "paid" }),
    );
  });

  it("tries again after a refusal instead of reporting success", async () => {
    const changes = new PaidCareerChanges();
    const save = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    changes.sync(career(), save);
    const done = vi.fn();
    void changes.apply(career(), boost).then(done);
    await Promise.resolve();
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(done).toHaveBeenCalledExactlyOnceWith(true);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("builds a second effect on the result of the first", async () => {
    const changes = new PaidCareerChanges();
    const saved: CareerState[] = [];
    const save = (next: CareerState) => saved.push(next) > 0;
    changes.sync(career(), save);
    const first = changes.apply(career(), boost);
    const second = changes.apply(career(), (c) => ({ ...c, trainingUpgradeRound: "1" }));
    await first;
    expect(saved).toHaveLength(1);
    changes.sync(saved[0]!, save);
    await expect(second).resolves.toBe(true);
    expect(saved[1]).toMatchObject({ boostUntil: "paid", trainingUpgradeRound: "1" });
  });

  it("never confirms an effect that another career or this one cannot use", async () => {
    const changes = new PaidCareerChanges();
    const save = vi.fn(() => true);
    changes.sync(career({ managerName: "Outro" }), save);
    await expect(changes.apply(career(), boost)).resolves.toBe(false);
    changes.sync(career(), save);
    await expect(changes.apply(career(), (c) => c)).resolves.toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it("carries the effect to the next page, and says that it is waiting", async () => {
    const delayed = vi.fn();
    const changes = new PaidCareerChanges(delayed);
    const closed = vi.fn(() => true);
    changes.sync(career(), closed);
    changes.leave();
    // The charge returns after the page closed: its save function is dead.
    const accepted = changes.apply(career(), boost);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(closed).not.toHaveBeenCalled();
    expect(delayed).toHaveBeenCalledTimes(1);
    const save = vi.fn(() => true);
    changes.sync(career({ round: 2 }), save);
    await expect(accepted).resolves.toBe(true);
    expect(save).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ round: 2, boostUntil: "paid" }),
    );
    // An effect that lands at once needs no notice.
    changes.sync(career(), save);
    await changes.apply(career(), boost);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(delayed).toHaveBeenCalledTimes(1);
  });

  it("is busy from the charge until the effect is in, for every page", async () => {
    const changes = new PaidCareerChanges();
    const seen: boolean[] = [];
    const stop = changes.subscribe(() => seen.push(changes.isBusy()));
    changes.sync(null, () => false);
    let answer!: (value: { ok: boolean }) => void;
    const charge = changes.charge(() => new Promise<{ ok: boolean }>((r) => (answer = r)));
    expect(changes.isBusy()).toBe(true);
    answer({ ok: true });
    await charge;
    const accepted = changes.apply(career(), boost);
    expect(changes.isBusy()).toBe(true);
    changes.sync(career(), () => true);
    await expect(accepted).resolves.toBe(true);
    expect(changes.isBusy()).toBe(false);
    expect(seen.at(-1)).toBe(false);
    await expect(changes.charge(() => Promise.reject(new Error("rede")))).rejects.toThrow("rede");
    expect(changes.isBusy()).toBe(false);
    stop();
  });
});
