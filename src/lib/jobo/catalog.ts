export const FIGURES = [
  { id: "nova", name: "Nova", src: "/figures/nova.jpg" },
  { id: "kian", name: "Kian", src: "/figures/kian.jpg" },
  { id: "mira", name: "Mira", src: "/figures/mira.jpg" },
  { id: "rem", name: "Rem", src: "/figures/rem.jpg" },
] as const;

export type FigureId = (typeof FIGURES)[number]["id"];

export const SPORTS = [
  { id: "fussball", label: "Fußball", emoji: "⚽", formats: ["Lattenschießen", "1 gegen 1", "2 gegen 2"], home: false },
  { id: "basketball", label: "Basketball", emoji: "🏀", formats: ["Horse", "1 gegen 1", "2 gegen 2"], home: false },
  { id: "tischtennis", label: "Tischtennis", emoji: "🏓", formats: ["1 gegen 1"], home: false },
  { id: "tennis", label: "Tennis", emoji: "🎾", formats: ["1 gegen 1"], home: false },
  { id: "padel", label: "Padel", emoji: "🎾", formats: ["2 gegen 2"], home: false },
  { id: "schach", label: "Schach", emoji: "♟️", formats: ["Bullet 1+0", "Blitz 3+2", "Blitz 5+0", "Rapid 10+0", "Rapid 15+10", "Klassisch 90+30", "Unbegrenzt", "Individuell"], home: true },
  { id: "darts", label: "Darts", emoji: "🎯", formats: ["501", "Around the Clock"], home: true },
  { id: "schnick", label: "Schere Stein Papier", emoji: "✊", formats: ["Best of 3", "Best of 5"], home: true },
] as const;

export const TEAM_FORMATS: Record<string, readonly string[]> = {
  fussball: ["Lattenschießen", "2 gegen 2"],
  basketball: ["Horse", "2 gegen 2"],
  padel: ["2 gegen 2"],
  darts: ["501 Duo", "Around the Clock Duo"],
  schnick: ["Jeder gegen jeden", "5 Legs Set"],
};

export function teamSports() {
  return SPORTS.filter((sport) => TEAM_FORMATS[sport.id]);
}

export const FORMATS = [...new Set(SPORTS.flatMap((sport) => [...sport.formats]))];

export const PLACE_NOTES: Record<string, { rating: number; votes: number; info: string }> = {
  bolz: {
    rating: 84,
    votes: 19,
    info: "Freier Bolzplatz am Kanal. Zwei Tore, kurzer Rasen, abends Laternen. Lattenschießen geht an der langen Seite.",
  },
  court: {
    rating: 76,
    votes: 11,
    info: "Ein Court, ein Korb hängt etwas schief. Harter Boden, Licht bis 22 Uhr. Horse und Eins gegen Eins.",
  },
  platte: {
    rating: 71,
    votes: 8,
    info: "Zwei Platten unter der Brücke. Oft Wind, kein Schlägerkasten. Wer spielt, bringt den Schläger mit.",
  },
  sand: {
    rating: 88,
    votes: 14,
    info: "Zwei Sandplätze, das Netz ist meist schon gespannt. Abends voll, morgens leer. Kein Verein nötig.",
  },
  padel: {
    rating: 91,
    votes: 22,
    info: "Zwei Käfige im Park. Schläger kann man an der Box leihen. Glas hinten, Zwei gegen Zwei.",
  },
  hafen: {
    rating: 79,
    votes: 6,
    info: "Bolzplatz am Hafen, ein Tor zum Wasser hin. Wind, harter Boden, abends die Kräne als Licht.",
  },
};

export const DEMO_POSITION = { lat: 52.4956, lng: 13.4138 };

export function sportLabel(id: string) {
  return SPORTS.find((s) => s.id === id)?.label ?? id;
}

export type ScoreRule = {
  text: string;
  kind: "race" | "horse" | "result";
  target?: number;
  winBy?: number;
};

export const FORMAT_RULES: Record<string, ScoreRule> = {
  "fussball|Lattenschießen": { kind: "race", target: 5, text: "Wer zuerst 5 Latten trifft, gewinnt. Fehlschuss zählt nicht." },
  "fussball|1 gegen 1": { kind: "race", target: 5, text: "Wer zuerst 5 Tore macht, gewinnt." },
  "fussball|2 gegen 2": { kind: "race", target: 5, text: "Wer zuerst 5 Tore macht, gewinnt." },
  "basketball|Horse": { kind: "horse", text: "Wer den Wurf nicht trifft, sammelt einen Buchstaben. H-O-R-S-E verliert." },
  "basketball|1 gegen 1": { kind: "race", target: 11, text: "Wer zuerst 11 Körbe macht, gewinnt." },
  "basketball|2 gegen 2": { kind: "race", target: 11, text: "Wer zuerst 11 Körbe macht, gewinnt." },
  "tischtennis|1 gegen 1": { kind: "race", target: 11, winBy: 2, text: "Bis 11, zwei Punkte Vorsprung." },
  "tennis|1 gegen 1": { kind: "race", target: 6, winBy: 2, text: "Ein Satz bis 6, zwei Spiele Vorsprung." },
  "padel|2 gegen 2": { kind: "race", target: 6, winBy: 2, text: "Bis 6 Spiele, zwei Vorsprung." },
  "schach|Bullet 1+0": { kind: "result", text: "1 Minute, kein Inkrement. Zeit abgelaufen verliert." },
  "schach|Blitz 3+2": { kind: "result", text: "3 Minuten plus 2 Sekunden pro Zug." },
  "schach|Blitz 5+0": { kind: "result", text: "5 Minuten, kein Inkrement." },
  "schach|Rapid 10+0": { kind: "result", text: "10 Minuten, kein Inkrement." },
  "schach|Rapid 15+10": { kind: "result", text: "15 Minuten plus 10 Sekunden pro Zug." },
  "schach|Klassisch 90+30": { kind: "result", text: "90 Minuten plus 30 Sekunden pro Zug." },
  "schach|Unbegrenzt": { kind: "result", text: "Keine Uhr. Matt, Aufgabe oder Remis." },
  "schach|Individuell": { kind: "result", text: "Eigene Zeit. Minuten und Inkrement, oder unbegrenzt." },
  "darts|501": { kind: "result", text: "Genau auf null, letzter Wurf ein Double. Wer zuerst fertig ist, gewinnt." },
  "darts|Around the Clock": { kind: "result", text: "1 bis 20 in Reihenfolge, dann Bull. Wer zuerst durch ist, gewinnt." },
  "darts|501 Duo": { kind: "result", text: "Zwei gegen zwei. Jedes Paar teilt sich 501. Genau auf null, letzter Wurf ein Double." },
  "darts|Around the Clock Duo": { kind: "result", text: "Zwei gegen zwei. Das Paar spielt 1 bis 20, dann Bull. Wer zuerst durch ist, gewinnt." },
  "schnick|Best of 3": { kind: "race", target: 2, text: "Wer zuerst 2 Runden gewinnt." },
  "schnick|Best of 5": { kind: "race", target: 3, text: "Wer zuerst 3 Runden gewinnt." },
  "schnick|Jeder gegen jeden": { kind: "race", target: 1, text: "Bis zu 5 Spieler. Jede Runde spielt jeder gegen jeden. Wer die meisten Runden gewinnt, gewinnt das Spiel." },
  "schnick|5 Legs Set": { kind: "race", target: 5, text: "Bis zu 5 Spieler. 5 Legs sind ein Set. Jedes Leg ist jeder gegen jeden." },
};

export function scoreRule(sport: string, format: string): ScoreRule {
  return FORMAT_RULES[`${sport}|${format}`] ?? { kind: "race", target: 5, text: "Wer zuerst 5 Punkte hat, gewinnt." };
}

export const RULES: Record<string, string> = {
  fussball: "Tore zählen nur, wenn beide sie so gesehen haben. Kein Körper, kein Nachtreten. Der Gastgeber trägt den Stand ein.",
  basketball: "Korb zählt, wenn der Ball durch ist. Foul ist Foul, auch ohne Pfiff. Horse: wer den Wurf nicht trifft, sammelt einen Buchstaben.",
  tischtennis: "Aufschlag wechselt alle zwei Punkte. Der Ball muss einmal auf der eigenen Seite aufkommen. Netz beim Aufschlag wird wiederholt.",
  tennis: "Ein Satz bis sechs, zwei Spiele Vorsprung. Aufschlagfehler zweimal, dann Punkt weg. Aus ist aus, wenn beide es sehen.",
  padel: "Nur zwei gegen zwei. Der Ball darf Glas und Gitter nehmen, der Boden zuerst auf der eigenen Seite. Aufschlag von unten.",
  schach: "Weiß beginnt. Eine Figur bleibt stehen, wenn die Hand weg ist. Matt oder Aufgabe beendet die Partie.",
  darts: "501: genau auf null, letzter Wurf ein Double. Around the Clock: 1 bis 20 in Reihenfolge, dann Bull. Überworfen bleibt der Rest stehen.",
  schnick: "Best of 3 oder Best of 5. Eine Minute Bedenkzeit, dann einloggen. Danach wird aufgedeckt. Stein schlägt Schere, Schere Papier, Papier Stein.",
};

export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}
