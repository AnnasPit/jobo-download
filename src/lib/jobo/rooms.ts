export type RoomId = "home" | "park" | "garden" | "fitness" | "map" | "social" | "teams" | "ranks" | "homeplay" | "avatar";

export type Hotspot = {
  id: string;
  label: string;
  mark: string;
  ring: "outer" | "inner";
  angle: number;
};

export const HOME_SPOTS: Hotspot[] = [
  { id: "social", label: "Social", mark: "💬", ring: "outer", angle: -90 },
  { id: "ranks", label: "Ränge", mark: "🏆", ring: "outer", angle: -45 },
  { id: "teams", label: "Team", mark: "👥", ring: "outer", angle: 0 },
  { id: "park", label: "Park", mark: "🌳", ring: "outer", angle: 45 },
  { id: "schach", label: "Schach", mark: "♟", ring: "outer", angle: 90 },
  { id: "darts", label: "Darts", mark: "◎", ring: "outer", angle: 135 },
  { id: "schnick", label: "Schnick", mark: "✂", ring: "outer", angle: 180 },
  { id: "avatar", label: "Avatar", mark: "", ring: "outer", angle: 225 },
  { id: "bett", label: "Bett", mark: "▭", ring: "inner", angle: -30 },
  { id: "fenster", label: "Fenster", mark: "▢", ring: "inner", angle: 30 },
  { id: "regal", label: "Regal", mark: "☰", ring: "inner", angle: 150 },
  { id: "kalender", label: "Kalender", mark: "▦", ring: "inner", angle: 210 },
  { id: "garten", label: "Garten", mark: "✿", ring: "inner", angle: 270 },
  { id: "fitness", label: "Fitness", mark: "＋", ring: "inner", angle: 330 },
];

export const RING_RADIUS = { outer: 0.38, inner: 0.22 } as const;

export const PARK_PROPS = [
  { id: "bank", label: "Bank", note: "Platzhalter. Später Sitzpunkt." },
  { id: "korb", label: "Korb", note: "Platzhalter. Später Basketball." },
  { id: "platte", label: "Platte", note: "Platzhalter. Später Tischtennis." },
  { id: "info", label: "Court-Info", note: "Platzhalter für die Infotafel." },
] as const;

export const GARDEN_COLS = 6;
export const GARDEN_ROWS = 6;

export const GARDEN_ITEMS = [
  { id: "grass", label: "Gras", mark: "▪", color: "#3d6b32" },
  { id: "ball", label: "Ball", mark: "●", color: "#e7ff6a" },
  { id: "bench", label: "Bank", mark: "▬", color: "#8d6b45" },
  { id: "tree", label: "Baum", mark: "▲", color: "#2f6b45" },
  { id: "flag", label: "Flagge", mark: "⚑", color: "#ff5a2a" },
  { id: "light", label: "Licht", mark: "◇", color: "#f3f0e4" },
  { id: "cup", label: "Pokal", mark: "🏆", color: "#e7ff6a" },
  { id: "flower", label: "Blume", mark: "✿", color: "#d46aa6" },
  { id: "path", label: "Weg", mark: "▢", color: "#6d6456" },
  { id: "stadium", label: "Stadion", mark: "▣", color: "#2ec8ff" },
] as const;

export type GardenItemId = (typeof GARDEN_ITEMS)[number]["id"];

export const STARTER_ITEMS: { id: GardenItemId; qty: number }[] = [
  { id: "grass", qty: 8 },
  { id: "ball", qty: 1 },
  { id: "bench", qty: 1 },
  { id: "flag", qty: 1 },
  { id: "light", qty: 1 },
  { id: "flower", qty: 2 },
  { id: "path", qty: 4 },
  { id: "tree", qty: 2 },
];

export const EXERCISES = [
  { name: "Bankdrücken", muscle: "Brust" },
  { name: "Kniebeuge", muscle: "Beine" },
  { name: "Kreuzheben", muscle: "Rücken" },
  { name: "Klimmzug", muscle: "Rücken" },
  { name: "Schulterdrücken", muscle: "Schultern" },
  { name: "Rudern", muscle: "Rücken" },
  { name: "Bizeps-Curl", muscle: "Arme" },
  { name: "Trizeps", muscle: "Arme" },
  { name: "Ausfallschritt", muscle: "Beine" },
  { name: "Plank", muscle: "Rumpf" },
] as const;

export const PLAN_TEMPLATES = ["Push", "Pull", "Legs", "Ganzkörper"] as const;

export function levelFromXp(xp: number) {
  return 1 + Math.floor(Math.max(0, xp) / 100);
}

export function withinReach(distanceM: number, radiusM: number, slackM = 40) {
  return distanceM <= radiusM + slackM;
}

export function pathMeters(points: { lat: number; lng: number }[]) {
  let meters = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const r = 6371000;
    const dLat = ((b.lat - a.lat) * Math.PI) / 180;
    const dLng = ((b.lng - a.lng) * Math.PI) / 180;
    const lat1 = (a.lat * Math.PI) / 180;
    const lat2 = (b.lat * Math.PI) / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    meters += 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  return Math.round(meters);
}
