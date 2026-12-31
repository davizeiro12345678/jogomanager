import { describe, expect, it } from "vitest";
import { goalChoreographyCue, type GoalFocus } from "./goal-choreography";

describe("goalChoreographyCue", () => {
  const focus: GoalFocus = {
    goalNumber: 1,
    side: "home",
    scorerId: "home-9",
    scorerAction: "kneeSlide",
    x: 42,
    z: 6,
    participantIds: ["home-10"],
  };

  it("returns idle when pulse is exhausted", () => {
    expect(goalChoreographyCue(0.02, focus)).toEqual({
      phase: "idle",
      cameraHint: "wide",
      intensity: 0,
      side: null,
    });
  });

  it("sequences celebration -> replay (netcam/orbit) -> return across pulse decay", () => {
    const impact = goalChoreographyCue(0.95, focus, "wide");
    expect(impact.phase).toBe("celebration");
    expect(impact.cameraHint).toBe("celebration");
    expect(impact.side).toBe("home");

    const replayA = goalChoreographyCue(0.7, focus, "wide");
    expect(replayA.phase).toBe("replay");
    expect(replayA.cameraHint).toBe("netcam");

    const replayB = goalChoreographyCue(0.7, focus, "netcam");
    expect(replayB.phase).toBe("replay");
    expect(replayB.cameraHint).toBe("orbit");

    const returning = goalChoreographyCue(0.25, focus, "orbit");
    expect(returning.phase).toBe("return");
    expect(returning.cameraHint).toBe("wide");
  });
});
