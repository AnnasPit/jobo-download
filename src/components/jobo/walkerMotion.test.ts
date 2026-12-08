import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createSim, directionFromVector, modeFromSpeed, stepMotion, type Sim } from "./walkerMotion.ts";

const view = { width: 390, height: 640 };

function run(sim: Sim, target: { x: number; y: number } | null, frames: number, dt = 0.016) {
  let s = sim;
  let sawRun = false;
  for (let i = 0; i < frames; i += 1) {
    s = stepMotion(s, target, dt, view);
    if (s.mode === "run") sawRun = true;
  }
  return { s, sawRun };
}

describe("8-way walker", () => {
  it("stops on a short tap without passing the point", () => {
    const { s } = run(createSim(120, 400), { x: 120, y: 360 }, 160);
    assert.ok(Math.abs(s.x - 120) < 1);
    assert.ok(Math.abs(s.y - 360) < 1.5);
    assert.equal(s.mode, "idle");
    assert.equal(s.direction, "N");
  });

  it("runs east across the lobby and arrives facing east", () => {
    const { s, sawRun } = run(createSim(40, 360), { x: 340, y: 360 }, 220);
    assert.equal(sawRun, true);
    assert.ok(Math.abs(s.x - 340) < 1.5);
    assert.equal(s.mode, "idle");
    assert.equal(s.direction, "E");
  });

  it("maps vectors to eight sectors and keeps the hysteresis deadband", () => {
    assert.equal(directionFromVector(1, 0, "S"), "E");
    assert.equal(directionFromVector(0, 1, "E"), "S");
    assert.equal(directionFromVector(0, -1, "S"), "N");
    assert.equal(directionFromVector(-1, 0, "S"), "W");
    assert.equal(directionFromVector(1, 1, "S"), "SE");
    assert.equal(directionFromVector(1, -1, "S"), "NE");
    assert.equal(directionFromVector(-1, 1, "S"), "SW");
    assert.equal(directionFromVector(-1, -1, "S"), "NW");
    const boundary = Math.tan(((22.5 - 4) * Math.PI) / 180);
    assert.equal(directionFromVector(1, boundary, "E"), "E");
  });

  it("does not walk faster on a diagonal", () => {
    let straight = createSim(80, 300);
    let diagonal = createSim(80, 300);
    for (let i = 0; i < 15; i += 1) {
      straight = stepMotion(straight, { x: 300, y: 300 }, 0.016, view);
      diagonal = stepMotion(diagonal, { x: 300, y: 520 }, 0.016, view);
    }
    const straightSpeed = Math.hypot(straight.vx, straight.vy);
    const diagonalSpeed = Math.hypot(diagonal.vx, diagonal.vy);
    assert.ok(Math.abs(straightSpeed - diagonalSpeed) < 25);
  });

  it("keeps walk and run from flickering around the threshold", () => {
    assert.equal(modeFromSpeed("walk", 180), "walk");
    assert.equal(modeFromSpeed("run", 180), "run");
    assert.equal(modeFromSpeed("run", 140), "walk");
    assert.equal(modeFromSpeed("walk", 5), "idle");
  });

  it("keeps the cycle phase when the direction changes", () => {
    let s: Sim = { ...createSim(80, 300), mode: "walk", vx: 140, vy: 0, phase: 0.4, direction: "E" };
    s = stepMotion(s, { x: 80, y: 120 }, 0.016, view);
    assert.ok(s.phase > 0.3);
  });
});
