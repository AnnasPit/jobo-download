export type QrPerson = { id: string; name: string };

export function encodePerson(id: string, name: string) {
  return `jobo1\n${id}\n${name.replace(/\s+/g, " ").trim()}`;
}

export function encodeJoin(matchId: number) {
  return `jobo-join\n${matchId}`;
}

export function decodeJoin(raw: string): number | null {
  const parts = raw.trim().split("\n");
  if (parts[0] !== "jobo-join") return null;
  const id = Number(parts[1]);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function decodePerson(raw: string): QrPerson | null {
  const parts = raw.trim().split("\n");
  if (parts[0] !== "jobo1" || parts.length < 3) return null;
  const id = parts[1].trim().slice(0, 80);
  const name = parts.slice(2).join(" ").trim().slice(0, 40);
  if (!id || !name) return null;
  if (!id.startsWith("npc:") && !id.startsWith("user:") && !id.startsWith("name:")) return null;
  return { id, name };
}
