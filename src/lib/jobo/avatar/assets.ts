import { AVATAR_MODES, AVATAR_SHEETS, frameSrc, type CharacterDef } from "@/lib/jobo/avatar/characters";

const cache = new Map<string, Promise<void>>();

function load(src: string) {
  const image = new Image();
  image.src = src;
  return image.decode?.().catch(() => undefined) ?? Promise.resolve();
}

export function preloadCharacter(character: CharacterDef) {
  const hit = cache.get(character.assetPath);
  if (hit) return hit;
  const job = Promise.all(
    AVATAR_SHEETS.flatMap((sheet) =>
      AVATAR_MODES.flatMap((mode) => Array.from({ length: character.frames }, (_, index) => load(frameSrc(character.assetPath, sheet, mode, index)))),
    ),
  ).then(() => undefined);
  cache.set(character.assetPath, job);
  return job;
}

export function preloadIdle(character: CharacterDef) {
  const key = `${character.assetPath}#idle`;
  const hit = cache.get(key);
  if (hit) return hit;
  const job = Promise.all(
    Array.from({ length: character.frames }, (_, index) => load(frameSrc(character.assetPath, "south", "idle", index))),
  ).then(() => undefined);
  cache.set(key, job);
  return job;
}
