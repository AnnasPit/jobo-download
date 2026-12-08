export const SELECTED_CHARACTER_KEY = "jobo.avatar.selectedCharacter";

export const AVATAR_SHEETS = ["south", "south-east", "east", "north-east", "north"] as const;
export const AVATAR_MODES = ["idle", "walk", "run"] as const;

export type AvatarSheet = (typeof AVATAR_SHEETS)[number];
export type AvatarClip = (typeof AVATAR_MODES)[number];

export type CharacterDef = {
  id: string;
  name: string;
  bodyId: "jobo-base-v1";
  assetPath: string;
  ready: boolean;
  frames: number;
  note?: string;
};

export const CHARACTERS: CharacterDef[] = [
  {
    id: "character-01",
    name: "Avatar 01",
    bodyId: "jobo-base-v1",
    assetPath: "/avatar/character-01",
    ready: true,
    frames: 8,
  },
  {
    id: "character-02",
    name: "Avatar 02",
    bodyId: "jobo-base-v1",
    assetPath: "/avatar/character-02",
    ready: true,
    frames: 8,
  },
  {
    id: "character-03",
    name: "Avatar 03",
    bodyId: "jobo-base-v1",
    assetPath: "/avatar/character-03",
    ready: true,
    frames: 8,
  },
];

export const DIRECTION_VISUAL = {
  S: { sheet: "south", flip: false },
  SE: { sheet: "south-east", flip: false },
  E: { sheet: "east", flip: false },
  NE: { sheet: "north-east", flip: false },
  N: { sheet: "north", flip: false },
  SW: { sheet: "south-east", flip: true },
  W: { sheet: "east", flip: true },
  NW: { sheet: "north-east", flip: true },
} as const;

export type AvatarDirection = keyof typeof DIRECTION_VISUAL;

export function characterById(id: string | null | undefined) {
  return CHARACTERS.find((item) => item.id === id && item.ready) ?? CHARACTERS[0];
}

export function resolveCharacterId(stored: string | null | undefined) {
  return characterById(stored).id;
}

export function frameSrc(assetPath: string, sheet: AvatarSheet, mode: AvatarClip, index: number) {
  const frame = String(index + 1).padStart(2, "0");
  return `${assetPath}/${sheet}/${mode}/${frame}.png`;
}
