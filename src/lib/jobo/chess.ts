export type Color = "w" | "b";
export type Kind = "k" | "q" | "r" | "b" | "n" | "p";
export type Piece = { c: Color; k: Kind };
export type Sq = number;
export type Castling = { wk: boolean; wq: boolean; bk: boolean; bq: boolean };
export type Pos = { b: (Piece | null)[]; t: Color; c: Castling; e: Sq | null };
export type Move = { f: Sq; t: Sq; p?: Kind };

const VAL: Record<Kind, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function startPos(): Pos {
  const b: (Piece | null)[] = Array(64).fill(null);
  const back: Kind[] = ["r", "n", "b", "q", "k", "b", "n", "r"];
  for (let f = 0; f < 8; f++) {
    b[f] = { c: "w", k: back[f] };
    b[8 + f] = { c: "w", k: "p" };
    b[48 + f] = { c: "b", k: "p" };
    b[56 + f] = { c: "b", k: back[f] };
  }
  return { b, t: "w", c: { wk: true, wq: true, bk: true, bq: true }, e: null };
}

function file(sq: Sq) {
  return sq % 8;
}
function rank(sq: Sq) {
  return Math.floor(sq / 8);
}
function opp(c: Color): Color {
  return c === "w" ? "b" : "w";
}

function ray(b: (Piece | null)[], from: Sq, df: number, dr: number, c: Color, out: Move[]) {
  let f = file(from) + df;
  let r = rank(from) + dr;
  while (f >= 0 && f < 8 && r >= 0 && r < 8) {
    const t = r * 8 + f;
    const p = b[t];
    if (!p) out.push({ f: from, t });
    else {
      if (p.c !== c) out.push({ f: from, t });
      break;
    }
    f += df;
    r += dr;
  }
}

function pushPawn(out: Move[], f: Sq, t: Sq, promo: boolean) {
  if (promo) out.push({ f, t, p: "q" });
  else out.push({ f, t });
}

function pseudo(pos: Pos, sq: Sq, out: Move[]) {
  const p = pos.b[sq];
  if (!p || p.c !== pos.t) return;
  const c = p.c;
  const b = pos.b;
  if (p.k === "n") {
    for (const [df, dr] of [
      [1, 2],
      [2, 1],
      [-1, 2],
      [-2, 1],
      [1, -2],
      [2, -1],
      [-1, -2],
      [-2, -1],
    ]) {
      const f = file(sq) + df;
      const r = rank(sq) + dr;
      if (f < 0 || f > 7 || r < 0 || r > 7) continue;
      const t = r * 8 + f;
      if (!b[t] || b[t]!.c !== c) out.push({ f: sq, t });
    }
  } else if (p.k === "k") {
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (!df && !dr) continue;
        const f = file(sq) + df;
        const r = rank(sq) + dr;
        if (f < 0 || f > 7 || r < 0 || r > 7) continue;
        const t = r * 8 + f;
        if (!b[t] || b[t]!.c !== c) out.push({ f: sq, t });
      }
    }
  } else if (p.k === "r" || p.k === "b" || p.k === "q") {
    const dirs =
      p.k === "r"
        ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
        : p.k === "b"
          ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
          : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const [df, dr] of dirs) ray(b, sq, df, dr, c, out);
  } else {
    const dir = c === "w" ? 1 : -1;
    const start = c === "w" ? 1 : 6;
    const oneR = rank(sq) + dir;
    const one = sq + dir * 8;
    if (oneR >= 0 && oneR < 8 && !b[one]) {
      pushPawn(out, sq, one, oneR === (c === "w" ? 7 : 0));
      const two = sq + dir * 16;
      if (rank(sq) === start && !b[two]) out.push({ f: sq, t: two });
    }
    for (const df of [-1, 1]) {
      const f = file(sq) + df;
      const r = rank(sq) + dir;
      if (f < 0 || f > 7 || r < 0 || r > 7) continue;
      const t = r * 8 + f;
      if ((b[t] && b[t]!.c !== c) || pos.e === t) pushPawn(out, sq, t, r === (c === "w" ? 7 : 0));
    }
  }
}

function attacked(b: (Piece | null)[], sq: Sq, by: Color) {
  for (const [df, dr] of [
    [1, 2],
    [2, 1],
    [-1, 2],
    [-2, 1],
    [1, -2],
    [2, -1],
    [-1, -2],
    [-2, -1],
  ]) {
    const f = file(sq) + df;
    const r = rank(sq) + dr;
    if (f < 0 || f > 7 || r < 0 || r > 7) continue;
    const p = b[r * 8 + f];
    if (p && p.c === by && p.k === "n") return true;
  }
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (!df && !dr) continue;
      const f = file(sq) + df;
      const r = rank(sq) + dr;
      if (f < 0 || f > 7 || r < 0 || r > 7) continue;
      const p = b[r * 8 + f];
      if (p && p.c === by && p.k === "k") return true;
    }
  }
  for (const df of [-1, 1]) {
    const f = file(sq) + df;
    const r = rank(sq) + (by === "w" ? -1 : 1);
    if (f < 0 || f > 7 || r < 0 || r > 7) continue;
    const p = b[r * 8 + f];
    if (p && p.c === by && p.k === "p") return true;
  }
  const slides: [number, number, Kind[]][] = [
    [1, 0, ["r", "q"]],
    [-1, 0, ["r", "q"]],
    [0, 1, ["r", "q"]],
    [0, -1, ["r", "q"]],
    [1, 1, ["b", "q"]],
    [1, -1, ["b", "q"]],
    [-1, 1, ["b", "q"]],
    [-1, -1, ["b", "q"]],
  ];
  for (const [df, dr, kinds] of slides) {
    let f = file(sq) + df;
    let r = rank(sq) + dr;
    while (f >= 0 && f < 8 && r >= 0 && r < 8) {
      const p = b[r * 8 + f];
      if (p) {
        if (p.c === by && kinds.includes(p.k)) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }
  return false;
}

function kingSq(b: (Piece | null)[], c: Color) {
  for (let i = 0; i < 64; i++) if (b[i]?.c === c && b[i]?.k === "k") return i;
  return -1;
}

function apply(pos: Pos, m: Move): Pos {
  const b = pos.b.slice();
  const p = b[m.f]!;
  b[m.f] = null;
  if (p.k === "p" && pos.e === m.t && !pos.b[m.t]) b[m.t + (p.c === "w" ? -8 : 8)] = null;
  b[m.t] = m.p ? { c: p.c, k: m.p } : p;
  const c = { ...pos.c };
  if (p.k === "k") {
    if (p.c === "w") {
      c.wk = false;
      c.wq = false;
    } else {
      c.bk = false;
      c.bq = false;
    }
    if (m.t - m.f === 2) {
      b[m.t - 1] = b[m.t + 1];
      b[m.t + 1] = null;
    } else if (m.f - m.t === 2) {
      b[m.t + 1] = b[m.t - 2];
      b[m.t - 2] = null;
    }
  }
  if (p.k === "r") {
    if (m.f === 0) c.wq = false;
    if (m.f === 7) c.wk = false;
    if (m.f === 56) c.bq = false;
    if (m.f === 63) c.bk = false;
  }
  if (m.t === 0) c.wq = false;
  if (m.t === 7) c.wk = false;
  if (m.t === 56) c.bq = false;
  if (m.t === 63) c.bk = false;
  const e = p.k === "p" && Math.abs(m.t - m.f) === 16 ? (m.f + m.t) / 2 : null;
  return { b, t: opp(p.c), c, e };
}

export function legalMoves(pos: Pos): Move[] {
  const moves: Move[] = [];
  for (let sq = 0; sq < 64; sq++) pseudo(pos, sq, moves);
  const me = pos.t;
  const enemy = opp(me);
  const king = me === "w" ? 4 : 60;
  if (pos.b[king]?.k === "k" && pos.b[king]?.c === me && !attacked(pos.b, king, enemy)) {
    const rights = pos.c;
    if ((me === "w" ? rights.wk : rights.bk) && !pos.b[king + 1] && !pos.b[king + 2] && pos.b[king + 3]?.k === "r") {
      if (!attacked(pos.b, king + 1, enemy) && !attacked(pos.b, king + 2, enemy)) moves.push({ f: king, t: king + 2 });
    }
    if (
      (me === "w" ? rights.wq : rights.bq) &&
      !pos.b[king - 1] &&
      !pos.b[king - 2] &&
      !pos.b[king - 3] &&
      pos.b[king - 4]?.k === "r"
    ) {
      if (!attacked(pos.b, king - 1, enemy) && !attacked(pos.b, king - 2, enemy)) moves.push({ f: king, t: king - 2 });
    }
  }
  return moves.filter((m) => {
    const next = apply(pos, m);
    const ksq = kingSq(next.b, me);
    return ksq >= 0 && !attacked(next.b, ksq, enemy);
  });
}

export function inCheck(pos: Pos) {
  const k = kingSq(pos.b, pos.t);
  return k >= 0 && attacked(pos.b, k, opp(pos.t));
}

export function applyMove(pos: Pos, m: Move) {
  return apply(pos, m);
}

export function pickComputer(pos: Pos): Move | null {
  const moves = legalMoves(pos);
  if (!moves.length) return null;
  const ranked = moves.map((m) => {
    const victim = pos.b[m.t];
    return { m, v: (victim ? VAL[victim.k] : 0) + Math.random() * 0.25 };
  });
  ranked.sort((a, b) => b.v - a.v);
  const top = ranked.filter((s) => s.v >= ranked[0].v - 0.2);
  return top[Math.floor(Math.random() * top.length)].m;
}

export const GLYPH: Record<Color, Record<Kind, string>> = {
  w: { k: "K", q: "D", r: "T", b: "L", n: "S", p: "B" },
  b: { k: "K", q: "D", r: "T", b: "L", n: "S", p: "B" },
};
