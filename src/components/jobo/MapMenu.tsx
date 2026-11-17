import { useEffect, useRef, useState } from "react";
import { PLACE_NOTES, haversine, sportLabel } from "@/lib/jobo/catalog";
import type { Venue } from "@/lib/jobo/types";

type Props = {
  here: { lat: number; lng: number };
  venues: Venue[];
  onClose: () => void;
  onCheckin?: (venueId: string) => void;
};

function project(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const x = ((lng + 180) / 360) * n * 256;
  const s = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * 256;
  return { x, y };
}

function unproject(x: number, y: number, zoom: number) {
  const n = 2 ** zoom * 256;
  const lng = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return { lat, lng };
}

export function MapMenu({ here, venues, onClose, onCheckin }: Props) {
  const [center, setCenter] = useState({ lat: here.lat, lng: here.lng });
  const [zoom, setZoom] = useState(16);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; lat: number; lng: number; moved: boolean } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 390, h: 520 });

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: Math.max(240, el.clientHeight) });
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const width = size.w;
  const height = size.h;
  const origin = project(center.lat, center.lng, zoom);
  const left = origin.x - width / 2;
  const top = origin.y - height / 2;
  const max = 2 ** zoom;
  const x0 = Math.floor(left / 256) - 1;
  const y0 = Math.max(0, Math.floor(top / 256) - 1);
  const x1 = Math.floor((left + width) / 256) + 1;
  const y1 = Math.min(max - 1, Math.floor((top + height) / 256) + 1);
  const tiles: { key: string; x: number; y: number; left: number; top: number }[] = [];
  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const wrapped = ((x % max) + max) % max;
      tiles.push({ key: `${zoom}-${x}-${y}`, x: wrapped, y, left: x * 256 - left, top: y * 256 - top });
    }
  }

  const q = query.trim().toLowerCase();
  const hits = q
    ? venues.filter((v) => {
        const sport = sportLabel(v.sports).toLowerCase();
        return v.name.toLowerCase().includes(q) || sport.includes(q);
      })
    : [];
  const place = venues.find((v) => v.id === picked) ?? null;
  const note = place ? PLACE_NOTES[place.id] : null;

  function focus(v: Venue) {
    setCenter({ lat: v.lat, lng: v.lng });
    setZoom(17);
    setPicked(v.id);
    setQuery("");
  }

  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-md flex-col bg-bg text-fg">
      <div className="flex items-center gap-2 px-4 pt-4">
        <input
          className="field min-w-0 flex-1"
          style={{ width: "auto" }}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Platz oder Sportart"
          aria-label="Standort suchen"
        />
        <button type="button" onClick={onClose} className="h-12 shrink-0 rounded-card bg-surface px-3 text-sm">
          Schließen
        </button>
      </div>
      {hits.length ? (
        <ul className="mx-4 mt-2 overflow-hidden rounded-card bg-surface">
          {hits.map((v) => (
            <li key={v.id}>
              <button type="button" onClick={() => focus(v)} className="flex w-full items-center justify-between px-3 py-3 text-left text-sm">
                <span>{v.name}</span>
                <span className="text-muted">{sportLabel(v.sports)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : q ? (
        <p className="px-4 pt-2 text-sm text-muted">Kein Platz mit diesem Namen.</p>
      ) : null}
      <div
        ref={frame}
        className="relative mt-3 min-h-0 flex-1 touch-none overflow-hidden bg-bg"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, lat: center.lat, lng: center.lng, moved: false };
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start) return;
          const dx = e.clientX - start.x;
          const dy = e.clientY - start.y;
          if (Math.hypot(dx, dy) > 5) start.moved = true;
          const from = project(start.lat, start.lng, zoom);
          setCenter(unproject(from.x - dx, from.y - dy, zoom));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        {tiles.map((t) => (
          <img
            key={t.key}
            alt=""
            draggable={false}
            src={`https://basemaps.cartocdn.com/dark_all/${zoom}/${t.x}/${t.y}.png`}
            className="pointer-events-none absolute h-64 w-64 max-w-none"
            style={{ left: t.left, top: t.top }}
          />
        ))}
        {venues.map((v) => {
          const p = project(v.lat, v.lng, zoom);
          return (
            <button
              key={v.id}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setPicked(v.id)}
              className={`absolute z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ${picked === v.id ? "bg-fg" : "bg-line"}`}
              style={{ left: p.x - left, top: p.y - top }}
              aria-label={v.name}
            />
          );
        })}
        {(() => {
          const p = project(here.lat, here.lng, zoom);
          return (
            <span
              className="pointer-events-none absolute z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg outline outline-2 outline-line"
              style={{ left: p.x - left, top: p.y - top }}
            />
          );
        })()}
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <button type="button" className="grid h-11 w-11 place-items-center rounded-card bg-surface text-lg" onClick={() => setZoom((z) => Math.min(18, z + 1))} aria-label="Näher">
            +
          </button>
          <button type="button" className="grid h-11 w-11 place-items-center rounded-card bg-surface text-lg" onClick={() => setZoom((z) => Math.max(13, z - 1))} aria-label="Weiter weg">
            −
          </button>
        </div>
        <p className="absolute bottom-2 left-3 text-xs text-muted">Karte © OpenStreetMap, © CARTO</p>
      </div>
      {place ? (
        <div className="space-y-2 border-t border-border bg-surface px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-display text-2xl leading-none">{place.name}</p>
              <p className="mt-1 text-sm text-muted">{sportLabel(place.sports)}</p>
            </div>
            <p className="text-right">
              <span className="font-display text-3xl text-line">{note ? note.rating : "–"}</span>
              <span className="block text-xs text-muted">{note ? `${note.votes} Stimmen` : "Keine Wertung"}</span>
            </p>
          </div>
          <p className="text-sm">{note?.info ?? "Zu diesem Platz gibt es noch keine Infos."}</p>
          <p className="text-xs text-muted">{Math.round(haversine(here, place))} m von dir</p>
          {onCheckin ? (
            <button type="button" onClick={() => onCheckin(place.id)} className="h-11 w-full rounded-card bg-line font-medium text-bg">
              Einchecken
            </button>
          ) : null}
        </div>
      ) : (
        <p className="px-4 py-3 text-sm text-muted">Zieh die Karte oder such einen Platz. Ein Punkt öffnet Bewertung und Infos.</p>
      )}
    </div>
  );
}
