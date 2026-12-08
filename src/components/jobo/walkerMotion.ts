export type AvatarMode = "idle" | "walk" | "run";

export type Direction = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

export const MOVEMENT_CONFIG = {
  spriteSize: 168,
  walkSpeed: 140,
  runSpeed: 320,
  acceleration: 900,
  deceleration: 1200,
  arrivalRadius: 3,
  runEnterDistance: 130,
  runExitDistance: 90,
  directionHysteresis: 8,
  maxDeltaTime: 0.032,
  walkEnterSpeed: 24,
  walkExitSpeed: 10,
  runEnterSpeed: 210,
  runExitSpeed: 155,
  strideWalk: 70,
  strideRun: 118,
  idleFrameSec: 0.16,
  faceSpeed: 18,
  boundsTop: 132,
  boundsBottom: 88,
  boundsSide: 36,
  frames: 8,
  footPad: 8,
};

const ORDER: Direction[] = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];

export type Sim = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mode: AvatarMode;
  direction: Direction;
  phase: number;
  idleTime: number;
  idleFrame: number;
};

export type ViewBox = { width: number; height: number };

export function createSim(x = 180, y = 420): Sim {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    mode: "idle",
    direction: "S",
    phase: 0,
    idleTime: 0,
    idleFrame: 0,
  };
}

export function modeFromSpeed(current: AvatarMode, speed: number): AvatarMode {
  const cfg = MOVEMENT_CONFIG;
  if (current === "run") {
    if (speed < cfg.runExitSpeed) return speed < cfg.walkExitSpeed ? "idle" : "walk";
    return "run";
  }
  if (current === "walk") {
    if (speed >= cfg.runEnterSpeed) return "run";
    if (speed < cfg.walkExitSpeed) return "idle";
    return "walk";
  }
  if (speed >= cfg.runEnterSpeed) return "run";
  if (speed >= cfg.walkEnterSpeed) return "walk";
  return "idle";
}

export function directionFromVector(dx: number, dy: number, current: Direction): Direction {
  if (dx === 0 && dy === 0) return current;
  const angle = Math.atan2(dy, dx);
  const sector = Math.PI / 4;
  let index = Math.round(angle / sector);
  if (index < 0) index += 8;
  index %= 8;
  const next = ORDER[index];
  if (next === current) return next;
  const center = (index > 4 ? index - 8 : index) * sector;
  let delta = angle - center;
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  const hyst = (MOVEMENT_CONFIG.directionHysteresis * Math.PI) / 180;
  if (Math.abs(delta) > sector / 2 - hyst) return current;
  return next;
}

export function frameOf(sim: Sim) {
  if (sim.mode === "idle") return sim.idleFrame % MOVEMENT_CONFIG.frames;
  return Math.floor(sim.phase * MOVEMENT_CONFIG.frames) % MOVEMENT_CONFIG.frames;
}

export function clampToView(x: number, y: number, view: ViewBox | null) {
  if (!view) return { x, y };
  const cfg = MOVEMENT_CONFIG;
  return {
    x: Math.max(cfg.boundsSide, Math.min(view.width - cfg.boundsSide, x)),
    y: Math.max(cfg.boundsTop, Math.min(view.height - cfg.boundsBottom, y)),
  };
}

export function stepMotion(prev: Sim, target: { x: number; y: number } | null, dt: number, view: ViewBox | null): Sim {
  const cfg = MOVEMENT_CONFIG;
  const step = Math.min(cfg.maxDeltaTime, Math.max(0, dt));
  const s: Sim = { ...prev };
  if (step === 0) return s;

  const goal = target ? clampToView(target.x, target.y, view) : null;
  const dx = goal ? goal.x - s.x : 0;
  const dy = goal ? goal.y - s.y : 0;
  const dist = Math.hypot(dx, dy);
  let moved = 0;

  if (goal && dist <= cfg.arrivalRadius) {
    moved = dist;
    s.x = goal.x;
    s.y = goal.y;
    s.vx = 0;
    s.vy = 0;
  } else {
    let cruise = cfg.walkSpeed;
    if (dist >= cfg.runEnterDistance || (s.mode === "run" && dist > cfg.runExitDistance)) cruise = cfg.runSpeed;
    const want = dist > 0.5 ? Math.min(cruise, Math.sqrt(2 * cfg.deceleration * dist)) : 0;
    const wantX = dist > 0.5 ? (dx / dist) * want : 0;
    const wantY = dist > 0.5 ? (dy / dist) * want : 0;
    const ax = wantX - s.vx;
    const ay = wantY - s.vy;
    const am = Math.hypot(ax, ay);
    const current = Math.hypot(s.vx, s.vy);
    const opposing = s.vx * wantX + s.vy * wantY < 0;
    const speeding = !opposing && Math.hypot(wantX, wantY) >= current - 1e-6;
    const rate = speeding ? cfg.acceleration : cfg.deceleration;
    const max = rate * step;
    if (am > max && am > 0) {
      s.vx += (ax / am) * max;
      s.vy += (ay / am) * max;
    } else {
      s.vx = wantX;
      s.vy = wantY;
    }

    let nx = s.x + s.vx * step;
    let ny = s.y + s.vy * step;
    if (goal) {
      if ((goal.x - s.x) * (goal.x - nx) <= 0) {
        nx = goal.x;
        s.vx = 0;
      }
      if ((goal.y - s.y) * (goal.y - ny) <= 0) {
        ny = goal.y;
        s.vy = 0;
      }
    }
    const placed = clampToView(nx, ny, view);
    if (view && placed.x !== nx) s.vx = 0;
    if (view && placed.y !== ny) s.vy = 0;
    moved = Math.hypot(placed.x - s.x, placed.y - s.y);
    s.x = placed.x;
    s.y = placed.y;
  }

  const speed = Math.hypot(s.vx, s.vy);
  const next = modeFromSpeed(s.mode, speed);
  if ((s.mode === "walk" || s.mode === "run") && (next === "walk" || next === "run")) {
    const stride = next === "run" ? cfg.strideRun : cfg.strideWalk;
    s.phase = (s.phase + moved / stride) % 1;
  } else if (next !== "idle") {
    s.phase = 0;
  }
  if (next === "idle" && s.mode !== "idle") {
    s.idleFrame = 0;
    s.idleTime = 0;
  } else if (next === "idle") {
    s.idleTime += step;
    while (s.idleTime >= cfg.idleFrameSec) {
      s.idleTime -= cfg.idleFrameSec;
      s.idleFrame = (s.idleFrame + 1) % cfg.frames;
    }
  }
  s.mode = next;

  if (speed >= cfg.faceSpeed) s.direction = directionFromVector(s.vx, s.vy, s.direction);
  return s;
}
