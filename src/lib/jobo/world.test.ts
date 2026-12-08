import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { levelFromXp, pathMeters, withinReach } from "./rooms.ts";

describe("world rules", () => {
  it("levels every 100 xp", () => {
    assert.equal(levelFromXp(0), 1);
    assert.equal(levelFromXp(99), 1);
    assert.equal(levelFromXp(100), 2);
  });

  it("allows a small gps slack and rejects far check-ins", () => {
    assert.equal(withinReach(90, 80), true);
    assert.equal(withinReach(200, 80), false);
  });

  it("sums a path instead of trusting a client distance", () => {
    const meters = pathMeters([
      { lat: 52.4956, lng: 13.4138 },
      { lat: 52.4966, lng: 13.4138 },
    ]);
    assert.ok(meters > 90 && meters < 140);
  });
});
