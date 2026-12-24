import type { CareerState } from "@/game/types";
import { sameCareer } from "./career-progress";

export type CareerChange = (career: CareerState) => CareerState;

interface Waiting {
  source: CareerState;
  change: CareerChange;
  finish: (accepted: boolean) => void;
}

const RETRY_MS = 250;
/** A normal save ends well before this; past it the player deserves a word. */
const NOTICE_MS = 4_000;

/**
 * Effects the server has already charged for. The career refuses a change while
 * an earlier save is still landing or uploading, and a refusal used to lose what
 * the player paid for behind a success message. Here the effect waits, through
 * a change of page too, and is then applied to the career as it is at that
 * moment, not as it was at the click. It does not survive a reload.
 */
export class PaidCareerChanges {
  private readonly waiting: Waiting[] = [];
  private career: CareerState | null = null;
  private save: (next: CareerState) => boolean = () => false;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private charging = 0;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly onDelay: () => void = () => {}) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** A payment is on its way or its effect is still waiting. */
  readonly isBusy = (): boolean => this.charging > 0 || this.waiting.length > 0;

  /** Runs the request that charges. Buttons and drills hold until it ends: a
   * drill started meanwhile used up the round that the player was paying for. */
  async charge<T>(request: () => Promise<T>): Promise<T> {
    this.charging += 1;
    this.notify();
    try {
      return await request();
    } finally {
      this.charging -= 1;
      this.notify();
    }
  }

  /** A page rendered: `career` is null while it cannot accept a change. */
  sync(career: CareerState | null, save: (next: CareerState) => boolean): void {
    this.career = career;
    this.save = save;
    this.run();
  }

  /** The page closed. What still waits goes to the next page that syncs. */
  leave(): void {
    this.sync(null, () => false);
  }

  /** Resolves true once the career accepted the effect. False means that it never
   * will: another career is open, or this one no longer has any use for it. */
  apply(source: CareerState, change: CareerChange): Promise<boolean> {
    return new Promise((resolve) => {
      const notice = setTimeout(this.onDelay, NOTICE_MS);
      const finish = (accepted: boolean) => {
        clearTimeout(notice);
        resolve(accepted);
      };
      this.waiting.push({ source, change, finish });
      this.run();
      this.notify();
    });
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }

  private run(): void {
    clearTimeout(this.retry);
    while (this.career && this.waiting.length > 0) {
      const { source, change, finish } = this.waiting[0]!;
      const next = sameCareer(source, this.career) ? change(this.career) : this.career;
      const useful = next !== this.career;
      if (useful && !this.save(next)) {
        this.retry = setTimeout(() => this.run(), RETRY_MS);
        return;
      }
      this.waiting.shift();
      // The next effect needs the career that this one produced.
      if (useful) this.career = null;
      finish(useful);
      this.notify();
    }
  }
}
