import { useEffect, useRef, useState } from "react";
import { preloadCharacter, preloadIdle } from "@/lib/jobo/avatar/assets";
import {
  AVATAR_MODES,
  CHARACTERS,
  DIRECTION_VISUAL,
  SELECTED_CHARACTER_KEY,
  characterById,
  frameSrc,
  type AvatarClip,
  type AvatarDirection,
  type CharacterDef,
} from "@/lib/jobo/avatar/characters";
import { MOVEMENT_CONFIG } from "@/components/jobo/walkerMotion";

const DIRS = Object.keys(DIRECTION_VISUAL) as AvatarDirection[];

export function writeSelectedCharacter(id: string) {
  localStorage.setItem(SELECTED_CHARACTER_KEY, characterById(id).id);
}

export function CharacterSelect({
  selectedId,
  onClose,
  onConfirm,
}: {
  selectedId: string;
  onClose: () => void;
  onConfirm: (id: string) => void;
}) {
  const [pick, setPick] = useState(selectedId);
  const [mode, setMode] = useState<AvatarClip>("idle");
  const [dir, setDir] = useState<AvatarDirection>("S");
  const [frame, setFrame] = useState(0);
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; dir: number } | null>(null);
  const character = characterById(pick);
  const visual = DIRECTION_VISUAL[dir];

  useEffect(() => {
    for (const item of CHARACTERS) {
      if (!item.ready) continue;
      void (item.id === pick ? preloadCharacter(item) : preloadIdle(item));
    }
  }, [pick]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      acc += dt;
      const step = mode === "idle" ? MOVEMENT_CONFIG.idleFrameSec : mode === "walk" ? 0.09 : 0.055;
      if (acc >= step) {
        acc = 0;
        setFrame((value) => (value + 1) % MOVEMENT_CONFIG.frames);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode, pick]);

  function confirm() {
    const next = CHARACTERS.find((item) => item.id === pick);
    if (!next?.ready) return;
    setBusy(true);
    void preloadCharacter(next).then(() => {
      writeSelectedCharacter(next.id);
      onConfirm(next.id);
    });
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/50" onPointerDown={onClose}>
      <div
        className="w-full rounded-t-3xl bg-bg px-4 pt-3 pb-8 text-fg"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-surface" />
        <div
          className="relative grid h-52 place-items-end overflow-hidden"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, dir: DIRS.indexOf(dir) };
          }}
          onPointerUp={(e) => {
            const start = drag.current;
            drag.current = null;
            if (!start) return;
            const dx = e.clientX - start.x;
            if (Math.abs(dx) < 24) return;
            const step = dx < 0 ? 1 : -1;
            setDir(DIRS[(start.dir + step + DIRS.length) % DIRS.length]);
          }}
        >
          {character.ready ? (
            <img
              src={frameSrc(character.assetPath, visual.sheet, mode, frame)}
              alt=""
              className="h-44 w-auto select-none"
              style={{ transform: visual.flip ? "scaleX(-1)" : undefined }}
              draggable={false}
            />
          ) : (
            <p className="mb-16 text-sm text-muted">Kein Sheet</p>
          )}
        </div>
        <div className="mt-2 flex justify-center gap-2">
          {AVATAR_MODES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setMode(item);
                setFrame(0);
              }}
              className={`h-8 rounded-full px-3 text-xs ${mode === item ? "bg-line text-bg" : "bg-surface text-muted"}`}
            >
              {item === "idle" ? "Idle" : item === "walk" ? "Gehen" : "Laufen"}
            </button>
          ))}
        </div>
        <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
          {CHARACTERS.map((item) => (
            <Card key={item.id} item={item} on={pick === item.id} onPick={() => item.ready && setPick(item.id)} />
          ))}
        </div>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onClose} className="h-12 flex-1 rounded-card bg-surface text-sm">
            Schließen
          </button>
          <button
            type="button"
            disabled={!character.ready || busy}
            onClick={confirm}
            className="h-12 flex-[1.4] rounded-card bg-line text-sm font-medium text-bg disabled:opacity-40"
          >
            Avatar übernehmen
          </button>
        </div>
      </div>
    </div>
  );
}

function Card({ item, on, onPick }: { item: CharacterDef; on: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      disabled={!item.ready}
      onClick={onPick}
      className={`w-28 shrink-0 rounded-card p-2 text-left ${on ? "bg-line text-bg" : "bg-surface"} disabled:opacity-50`}
    >
      <span className="grid h-24 place-items-end">
        {item.ready ? (
          <img src={frameSrc(item.assetPath, "south", "idle", 0)} alt="" className="h-24 w-auto" draggable={false} />
        ) : (
          <span className="mb-6 text-xs text-muted">{item.note}</span>
        )}
      </span>
      <span className="mt-1 block text-sm font-medium">{item.name}</span>
    </button>
  );
}
