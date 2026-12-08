import { useEffect, useRef, useState } from "react";
import { preloadCharacter } from "@/lib/jobo/avatar/assets";
import {
  AVATAR_MODES,
  AVATAR_SHEETS,
  DIRECTION_VISUAL,
  characterById,
  frameSrc,
  type AvatarClip,
  type AvatarSheet,
} from "@/lib/jobo/avatar/characters";
import {
  MOVEMENT_CONFIG,
  clampToView,
  createSim,
  frameOf,
  stepMotion,
  type Sim,
} from "@/components/jobo/walkerMotion";

const FRAMES = Array.from({ length: MOVEMENT_CONFIG.frames }, (_, index) => index);
const FOOT = (MOVEMENT_CONFIG.footPad * MOVEMENT_CONFIG.spriteSize) / 256;

export function Walker({ characterId, onPosition }: { characterId: string; onPosition?: (x: number, y: number, idle: boolean) => void }) {
  const character = characterById(characterId);
  const [path, setPath] = useState(character.assetPath);
  const area = useRef<HTMLDivElement>(null);
  const mover = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const imgs = useRef<Record<string, HTMLImageElement | null>>({});
  const shown = useRef("");
  const sim = useRef<Sim>(createSim());
  const goal = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  const placed = useRef(false);

  function aim(clientX: number, clientY: number) {
    const box = area.current?.getBoundingClientRect();
    if (!box) return;
    goal.current = clampToView(clientX - box.left, clientY - box.top, { width: box.width, height: box.height });
  }

  function keyOf(sheet: AvatarSheet, mode: AvatarClip, index: number) {
    return `${sheet}-${mode}-${index}`;
  }

  useEffect(() => {
    let alive = true;
    const next = character;
    void preloadCharacter(next).then(() => {
      if (alive) setPath(next.assetPath);
    });
    return () => {
      alive = false;
    };
  }, [character]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const paint = (state: Sim) => {
      const visual = DIRECTION_VISUAL[state.direction];
      if (mover.current) mover.current.style.transform = `translate3d(${state.x}px, ${state.y}px, 0)`;
      if (face.current) face.current.style.transform = visual.flip ? "scaleX(-1)" : "scaleX(1)";
      const key = keyOf(visual.sheet, state.mode, frameOf(state));
      if (shown.current === key) return;
      const hide = imgs.current[shown.current];
      const show = imgs.current[key];
      if (hide) hide.style.visibility = "hidden";
      if (show) show.style.visibility = "visible";
      shown.current = key;
    };

    const loop = (now: number) => {
      if (document.hidden) {
        last = now;
        raf = requestAnimationFrame(loop);
        return;
      }
      const box = area.current?.getBoundingClientRect();
      const view = box ? { width: box.width, height: box.height } : null;
      if (view && !placed.current) {
        const spot = clampToView(view.width / 2, view.height * 0.62, view);
        sim.current = { ...sim.current, x: spot.x, y: spot.y };
        placed.current = true;
      }
      const dt = Math.min(MOVEMENT_CONFIG.maxDeltaTime, (now - last) / 1000);
      last = now;
      sim.current = stepMotion(sim.current, goal.current, dt, view);
      if (
        goal.current &&
        sim.current.mode === "idle" &&
        Math.hypot(sim.current.vx, sim.current.vy) < MOVEMENT_CONFIG.walkExitSpeed
      ) {
        const left = Math.hypot(goal.current.x - sim.current.x, goal.current.y - sim.current.y);
        if (left <= MOVEMENT_CONFIG.arrivalRadius && !held.current) goal.current = null;
      }
      paint(sim.current);
      onPosition?.(sim.current.x, sim.current.y, sim.current.mode === "idle");
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      ref={area}
      className="absolute inset-x-0 top-0 bottom-16 z-0 touch-none"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        held.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        aim(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (held.current) aim(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        held.current = false;
      }}
      onPointerCancel={() => {
        held.current = false;
      }}
    >
      <div ref={mover} className="pointer-events-none absolute top-0 left-0 h-0 w-0 will-change-transform">
        <div ref={face} className="h-0 w-0" style={{ transformOrigin: "center bottom" }}>
          {AVATAR_SHEETS.flatMap((sheet) =>
            AVATAR_MODES.flatMap((mode) =>
              FRAMES.map((index) => {
                const key = keyOf(sheet, mode, index);
                return (
                  <img
                    key={key}
                    ref={(node) => {
                      imgs.current[key] = node;
                    }}
                    src={frameSrc(path, sheet, mode, index)}
                    alt=""
                    draggable={false}
                    className="pointer-events-none absolute top-0 left-0 max-w-none select-none"
                    style={{
                      height: MOVEMENT_CONFIG.spriteSize,
                      visibility: key === "south-idle-0" ? "visible" : "hidden",
                      transform: `translate(-50%, -100%) translateY(${FOOT}px)`,
                    }}
                  />
                );
              }),
            ),
          )}
        </div>
      </div>
    </div>
  );
}
