import { haversine } from "@/lib/jobo/catalog";
import type { Venue } from "@/lib/jobo/types";

type Props = {
  here: { lat: number; lng: number };
  venues: Venue[];
  real: boolean;
  onOpen: () => void;
};

export function Minimap({ here, venues, real, onOpen }: Props) {
  const range = 450;
  const radius = 34;
  const blips = venues
    .map((v) => {
      const east = (v.lng - here.lng) * 111320 * Math.cos((here.lat * Math.PI) / 180);
      const north = (v.lat - here.lat) * 110540;
      const dist = haversine(here, v);
      return {
        id: v.id,
        name: v.name,
        x: (east / range) * radius,
        y: (-north / range) * radius,
        dist,
      };
    })
    .filter((b) => b.x * b.x + b.y * b.y <= radius * radius);
  return (
    <button type="button" onClick={onOpen} className="flex flex-col items-center gap-1" aria-label="Karte öffnen">
      <div className="radar relative h-20 w-20 overflow-hidden rounded-full border border-line/40" aria-label="Karte der Sportplätze in der Nähe">
        <span className="absolute top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-line" />
        {blips.map((b) => (
          <span
            key={b.id}
            title={b.name}
            className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-line"
            style={{ left: `calc(50% + ${b.x}px)`, top: `calc(50% + ${b.y}px)` }}
          />
        ))}
        <span className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg" />
      </div>
      <p className="text-xs text-muted">{real ? "Dein Standort" : "Karte"}</p>
    </button>
  );
}
