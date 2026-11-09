export const FIGURES = [
  { id: "nova", name: "Nova", src: "/figures/nova.jpg" },
  { id: "kian", name: "Kian", src: "/figures/kian.jpg" },
  { id: "mira", name: "Mira", src: "/figures/mira.jpg" },
  { id: "rem", name: "Rem", src: "/figures/rem.jpg" },
] as const;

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

export const TEAM_FORMATS = {
  fussball: ["Lattenschießen", "2 gegen 2"],
  basketball: ["Horse", "2 gegen 2"],
  padel: ["2 gegen 2"],
  darts: ["501 Duo", "Around the Clock Duo"],
  schnick: ["Jeder gegen jeden", "5 Legs Set"],
};
