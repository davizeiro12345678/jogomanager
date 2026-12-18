import { describe, expect, it } from "vitest";
import { getClip, selectClip, type PlayerAction } from "./animation";
import { refineFootballAction } from "./football-action";
import { settleControlArms } from "./athlete-posture";
import { gaitPoseAt } from "./gait-kinematics";
import { handBoneSpecs, fingerX } from "./player-hands";

const FORBIDDEN_AUTO_POSSESSION_CLIPS = new Set([
  "juggleKeepUp",
  "rabona",
  "trivela",
  "scoopLift",
  "rouletteSpin",
  "shieldBall",
  "shieldTurnOut",
  "oneTwoRun",
  "cushion",
  "flipFlap",
  "cruyffTurn",
  "heelFlick",
  "scissorsDouble",
  "dummyRun",
  "encourageTeammate",
]);

describe("ball possession and anatomical hand contracts", () => {
  it("absorbs overhead blends on reception without changing authored overhead actions", () => {
    const raised = {
      ...getClip("idle")({ t: 0, u: 0, speed: 0, stride: 0, seed: 5 }),
      armLPitch: -2.6,
      armRPitch: -2.8,
      armLRoll: 1.4,
      armRRoll: -1.3,
      elbowL: -1.7,
      elbowR: -2,
    };
    for (const speed of [0, 0.34, 0.45, 2, 6, 9]) {
      for (const action of [null, "trap", "turn", "intercept"] as const) {
        const pose = { ...raised };
        settleControlArms(pose, speed, action !== "trap", action);
        for (const side of ["L", "R"] as const) {
          const pitch = pose[`arm${side}Pitch`];
          const elbow = pose[`elbow${side}`];
          const roll = pose[`arm${side}Roll`];
          expect(Math.abs(roll)).toBeLessThan(0.67);
          expect(
            0.3 * Math.cos(pitch) * Math.cos(roll) + 0.26 * Math.cos(pitch + elbow),
          ).toBeGreaterThan(0.16);
        }
      }
    }
    for (const action of ["throwIn", "celebrate", "saveHigh", "header", "shot", "pass"] as const) {
      const pose = { ...raised };
      settleControlArms(pose, 0, true, action);
      expect(pose).toEqual(raised);
    }
  });
  it("does not switch a stationary holder to a stoppage gesture at either LOD", () => {
    for (let seed = 0; seed < 48; seed++) {
      const state = {
        isGK: false,
        action: null,
        speed: 0.1,
        hasBall: true,
        ballDist: 0.15,
        stamina: 83,
        defending: false,
        seed,
        time: seed * 0.73,
      };
      expect(selectClip({ ...state, stopped: true })).toBe(
        selectClip({ ...state, stopped: false }),
      );
    }
  });
  it("never auto-selects showboat trick-spam or overhead-wave clips when holding the ball", () => {
    for (const speed of [0, 0.2, 0.6, 1.5, 3.0, 5.8, 7.6, 9.2]) {
      for (let seed = 0; seed < 25; seed++) {
        for (const time of [0, 2, 4, 6, 9, 15, 24]) {
          const clip = selectClip({
            isGK: false,
            action: null,
            speed,
            hasBall: true,
            ballDist: 0.2,
            stamina: 85,
            defending: false,
            stopped: false,
            seed,
            time,
          });
          expect(FORBIDDEN_AUTO_POSSESSION_CLIPS.has(clip)).toBe(false);
        }
      }
    }
  });

  it("keeps arms below shoulder height across all auto-selected hasBall clips and trap/pass/shot actions", () => {
    const leg = { thigh: 0.44, shin: 0.42 };
    for (const speed of [0, 0.8, 2.0, 4.0, 6.2, 8.5]) {
      for (let seed = 0; seed < 12; seed++) {
        const clip = selectClip({
          isGK: false,
          action: null,
          speed,
          hasBall: true,
          ballDist: 0.2,
          stamina: 90,
          defending: false,
          stopped: false,
          seed,
          time: seed * 3.1,
        });
        const evalClip = getClip(clip);
        for (const u of [0, 0.25, 0.5, 0.75, 1]) {
          const pose = evalClip({ t: u * 1.4, u, speed, stride: Math.min(1, speed / 7), seed });
          expect(pose.armLPitch).toBeGreaterThan(-0.95);
          expect(pose.armRPitch).toBeGreaterThan(-0.95);
          expect(pose.armLRoll).toBeLessThan(0.68);
          expect(pose.armRRoll).toBeGreaterThan(-0.68);
        }
      }
    }

    for (const action of ["trap", "pass", "shot"] as PlayerAction[]) {
      for (const u of [0.1, 0.35, 0.5, 0.75]) {
        const pose = getClip(
          action === "pass" ? "passShort" : action === "shot" ? "shotLow" : "trap",
        )({
          t: u,
          u,
          speed: 3,
          stride: 0.4,
          seed: 7,
        });
        refineFootballAction(pose, action, u, leg, "right");
        expect(pose.armLPitch).toBeGreaterThan(-0.85);
        expect(pose.armRPitch).toBeGreaterThan(-0.85);
        expect(pose.armLRoll).toBeLessThan(0.65);
        expect(pose.armRRoll).toBeGreaterThan(-0.65);
      }
    }

    const gait = gaitPoseAt(1.2, 5.5, leg, undefined, {
      forward: 5.5,
      lateral: 0,
      stamina: 90,
      turnRate: 0,
      hasBall: true,
      style: 3,
    }).pose;
    expect(gait.armLRoll).toBeLessThan(0.4);
    expect(gait.armRRoll).toBeGreaterThan(-0.4);
  });

  it("places thumb and index finger on the lateral (+side) radial side for palm-forward +Z chirality", () => {
    const specs = handBoneSpecs(0.04);
    const thumbL = specs.find((b) => b.joint === "thumbL")!;
    const thumbR = specs.find((b) => b.joint === "thumbR")!;
    expect(thumbL.offset[0]).toBeGreaterThan(0);
    expect(thumbR.offset[0]).toBeLessThan(0);
    expect(fingerX(0, 0.04, 1)).toBeGreaterThan(fingerX(3, 0.04, 1));
    expect(fingerX(0, 0.04, -1)).toBeLessThan(fingerX(3, 0.04, -1));
  });
});
