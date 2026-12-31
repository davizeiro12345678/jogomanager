import { describe, expect, it } from "vitest";

import { BALL_PHYSICS_RADIUS, createRapierBallAuthority } from "./rapier-ball-authority";

describe("RapierBallAuthority", () => {
  it("writes Rapier gravity and pitch contact back to canonical ball state", async () => {
    const physics = await createRapierBallAuthority({ fieldX: 52.5, fieldZ: 34 });
    const ball = {
      x: 0,
      z: 0,
      height: 3.4,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      holder: null as string | null,
    };

    try {
      for (let tick = 0; tick < 600; tick += 1) physics.step(1 / 60, ball, null);

      expect(ball.height).toBeGreaterThanOrEqual(BALL_PHYSICS_RADIUS - 0.001);
      expect(ball.height).toBeLessThan(0.3);
    } finally {
      physics.dispose();
    }
  });

  it("uses a kinematic Rapier target while a player holds the ball", async () => {
    const physics = await createRapierBallAuthority({ fieldX: 52.5, fieldZ: 34 });
    const ball = {
      x: 0,
      z: 0,
      height: BALL_PHYSICS_RADIUS,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      holder: "home-9" as string | null,
    };
    const holder = { id: "home-9", x: 4, z: -2, vx: 3, vz: 0 };

    try {
      physics.step(1 / 30, ball, holder);

      expect(ball.x).toBeGreaterThan(holder.x + 0.65);
      expect(ball.height).toBeCloseTo(BALL_PHYSICS_RADIUS, 3);
    } finally {
      physics.dispose();
    }
  });

  it("writes a Rapier post rebound back to the canonical velocity", async () => {
    const physics = await createRapierBallAuthority({ fieldX: 52.5, fieldZ: 34 });
    const ball = {
      x: 49.95,
      z: 3.66,
      height: 1.22,
      vx: 14,
      vy: 0,
      vz: 0,
      spin: 0,
      holder: null as string | null,
    };

    try {
      let reversedAfterPost = false;
      for (let tick = 0; tick < 30; tick += 1) {
        physics.step(1 / 120, ball, null);
        reversedAfterPost ||= ball.vx < -0.2;
      }

      expect(reversedAfterPost).toBe(true);
    } finally {
      physics.dispose();
    }
  });

  it("places stationary holders ahead of their facing side (home +x, away -x)", async () => {
    const physics = await createRapierBallAuthority({ fieldX: 52.5, fieldZ: 34 });
    try {
      const homeBall = {
        x: 0,
        z: 0,
        height: BALL_PHYSICS_RADIUS,
        vx: 0,
        vy: 0,
        vz: 0,
        spin: 0,
        holder: "home-9" as string | null,
      };
      physics.step(1 / 30, homeBall, { id: "home-9", side: "home", x: 10, z: 2, vx: 0, vz: 0 });
      expect(homeBall.x).toBeCloseTo(10.9, 4);
      expect(homeBall.z).toBeCloseTo(2, 4);

      const awayBall = {
        ...homeBall,
        holder: "away-9" as string | null,
      };
      physics.step(1 / 30, awayBall, { id: "away-9", side: "away", x: 10, z: 2, vx: 0, vz: 0 });
      expect(awayBall.x).toBeCloseTo(9.1, 4);
      expect(awayBall.z).toBeCloseTo(2, 4);

      // Legacy callers omitting `side` still infer away from the `away-` id prefix.
      const inferredBall = {
        ...homeBall,
        holder: "away-10" as string | null,
      };
      physics.step(1 / 30, inferredBall, { id: "away-10", x: -5, z: 1, vx: 0, vz: 0 });
      expect(inferredBall.x).toBeCloseTo(-5.9, 4);
    } finally {
      physics.dispose();
    }
  });

  it("scales Magnus and wind impulses by ball mass so acceleration stays physically bounded", async () => {
    const physics = await createRapierBallAuthority({ fieldX: 52.5, fieldZ: 34 });
    try {
      physics.setCondition("clear", { x: 0, z: 2.0 });
      const ball = {
        x: 0,
        z: 0,
        height: 2.5,
        vx: 20,
        vy: 1,
        vz: 0,
        spin: 4,
        holder: null as string | null,
      };
      physics.step(1 / 30, ball, null);
      // Unscaled impulse on a ~0.0072 kg sphere previously spiked vz by > 1 m/s in a single 33 ms step.
      // With mass scaling, dv = (spin * 0.045 + windZ * 0.045) * dt ≈ 0.009 m/s.
      expect(Math.abs(ball.vz)).toBeLessThan(0.05);
      expect(ball.vz).toBeGreaterThan(0.002);
    } finally {
      physics.dispose();
    }
  });
});
