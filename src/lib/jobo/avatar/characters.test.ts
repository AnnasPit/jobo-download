import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CHARACTERS, frameSrc, resolveCharacterId } from "./characters.ts";

describe("character catalog", () => {
  it("falls back when the stored id is missing or not ready", () => {
    assert.equal(resolveCharacterId(null), "character-01");
    assert.equal(resolveCharacterId("nope"), "character-01");
    assert.equal(resolveCharacterId("character-02"), "character-02");
    assert.equal(resolveCharacterId("character-03"), "character-03");
  });

  it("builds a stable frame path", () => {
    const first = CHARACTERS[0];
    assert.equal(frameSrc(first.assetPath, "north-east", "run", 7), "/avatar/character-01/north-east/run/08.png");
  });
});
