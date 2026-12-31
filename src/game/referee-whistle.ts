import type { MatchEventLog } from "./types";
import { reportSilent } from "@/lib/silent-errors";

export function refereeWhistlePattern(type: MatchEventLog["type"]): readonly number[] {
  switch (type) {
    case "kickoff":
      return [0.26];
    case "foul":
    case "offside":
      return [0.15];
    case "halftime":
      return [0.17, 0.24];
    case "fulltime":
      return [0.17, 0.17, 0.37];
    default:
      return [];
  }
}

/** Opt-in synthesized referee signal; never controls the simulation clock. */
export class RefereeWhistle {
  private disposed = false;
  private nextAt = 0;
  private constructor(private readonly context: AudioContext) {}
  static create(): RefereeWhistle | null {
    if (typeof window === "undefined" || !window.AudioContext) return null;
    try {
      const context = new window.AudioContext();
      void context.resume().catch(() => undefined);
      return new RefereeWhistle(context);
    } catch (error) {
      reportSilent("match.whistle", error, {
        classification: "degradation",
        feature: "whistle",
        phase: "create",
        dedupeKey: "whistle-create",
      });
      return null;
    }
  }
  play(type: MatchEventLog["type"]) {
    if (this.disposed || document.hidden || this.context.state !== "running") return;
    const pattern = refereeWhistlePattern(type);
    if (!pattern.length) return;
    const ac = this.context;
    if (ac.currentTime < this.nextAt) return;
    let start = ac.currentTime + 0.015;
    for (const duration of pattern) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(2900, start);
      osc.frequency.linearRampToValueAtTime(3300, start + duration);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.045, start + 0.018);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      osc.connect(gain).connect(ac.destination);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(start);
      osc.stop(start + duration + 0.01);
      start += duration + 0.09;
    }
    this.nextAt = start;
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    void this.context.close().catch(() => undefined);
  }
}
