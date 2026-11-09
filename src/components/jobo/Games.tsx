import { useEffect, useMemo, useRef, useState } from "react";
import { SPORTS } from "@/lib/jobo/catalog";
import { GLYPH, applyMove, inCheck, legalMoves, pickComputer, startPos, type Move, type Pos } from "@/lib/jobo/chess";

type Props = {
  onSaved: (input: {
    sport: string;
    format: string;
    mode: "ranked" | "casual";
    opponentLabel: string;
    opponentKey: string | null;
    score: string;
    winner: "me" | "opponent" | "";
    aborted: boolean;
    vsComputer: boolean;
    confirmed: boolean;
  }) => void;
};

const HAND = [
  { id: "stein", label: "Stein" },
  { id: "papier", label: "Papier" },
  { id: "schere", label: "Schere" },
] as const;

function beats(a: string, b: string) {
  return (
    (a === "stein" && b === "schere") ||
    (a === "schere" && b === "papier") ||
    (a === "papier" && b === "stein")
  );
}

export function Games({
  onSaved,
  only,
  forceVersus,
  lockRanked,
  rankedStart,
  opponentName,
  startFormat,
}: Props & {
  only?: "schnick" | "schach" | "darts";
  forceVersus?: "computer" | "person";
  lockRanked?: boolean;
  rankedStart?: boolean;
  opponentName?: string;
  startFormat?: string;
}) {
  const [game, setGame] = useState<"schach" | "darts" | "schnick">(only ?? "schnick");
  const [versus, setVersus] = useState<"computer" | "person">(forceVersus ?? "computer");
  const [person, setPerson] = useState(opponentName ?? "");
  const [ranked, setRanked] = useState(Boolean(rankedStart));
  const activeVersus = forceVersus ?? versus;
  const opponent = activeVersus === "computer" ? "Computer" : person.trim() || "Freund";
  const vsComputer = activeVersus === "computer";
  const mode = vsComputer || lockRanked || !ranked ? "casual" : "ranked";
  const active = only ?? game;

  return (
    <div className="flex flex-col gap-4">
      {only ? null : (
        <div>
          <p className="font-display text-2xl">Zu Hause</p>
          <p className="text-sm text-muted">Schach, Darts und Schere-Stein-Papier. Der Computer zählt nie.</p>
        </div>
      )}
      {only ? null : (
        <div className="grid grid-cols-3 gap-2">
          {([
            ["schnick", "Schnick"],
            ["schach", "Schach"],
            ["darts", "Darts"],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setGame(id)} className={game === id ? "tab tab-on" : "tab"}>
              {label}
            </button>
          ))}
        </div>
      )}
      {forceVersus ? null : (
        <div className="flex gap-2">
          <button type="button" className={versus === "computer" ? "tab tab-on" : "tab"} onClick={() => setVersus("computer")}>
            Computer
          </button>
          <button type="button" className={versus === "person" ? "tab tab-on" : "tab"} onClick={() => setVersus("person")}>
            Person
          </button>
        </div>
      )}
      {activeVersus === "person" && !opponentName ? (
        <label className="flex flex-col gap-1 text-sm">
          Name des Gegners
          <input className="field" value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Am selben Gerät" />
        </label>
      ) : null}
      {lockRanked || vsComputer ? (
        <p className="text-sm text-muted">{vsComputer ? "PC-Spiel bleibt Casual. Es wird nicht getrackt." : "Casual Mix wird nicht getrackt."}</p>
      ) : rankedStart ? (
        <p className="text-sm text-muted">Ranked MMR wird getrackt.</p>
      ) : (
        <label className="flex items-center justify-between gap-3 rounded-card bg-surface px-3 py-3 text-sm">
          <span>Rangliste {ranked ? "wird getrackt" : "wird nicht getrackt"}</span>
          <input type="checkbox" checked={ranked} onChange={(e) => setRanked(e.target.checked)} />
        </label>
      )}
      {active === "schnick" ? <Rps opponent={opponent} vsComputer={vsComputer} mode={mode} startFormat={startFormat} onSaved={onSaved} /> : null}
      {active === "schach" ? <Chess opponent={opponent} vsComputer={vsComputer} mode={mode} startFormat={startFormat} onSaved={onSaved} /> : null}
      {active === "darts" ? <Darts opponent={opponent} vsComputer={vsComputer} mode={mode} startFormat={startFormat} onSaved={onSaved} /> : null}
    </div>
  );
}

function Rps({
  opponent,
  vsComputer,
  mode,
  startFormat,
  onSaved,
}: {
  opponent: string;
  vsComputer: boolean;
  mode: "ranked" | "casual";
  startFormat?: string;
  onSaved: Props["onSaved"];
}) {
  const [format, setFormat] = useState<"Best of 3" | "Best of 5">(startFormat === "Best of 5" ? "Best of 5" : "Best of 3");
  const need = format === "Best of 5" ? 3 : 2;
  const [mine, setMine] = useState(0);
  const [theirs, setTheirs] = useState(0);
  const [pick, setPick] = useState<(typeof HAND)[number]["id"] | "">("");
  const [locked, setLocked] = useState(false);
  const [themLocked, setThemLocked] = useState(false);
  const [themHand, setThemHand] = useState<(typeof HAND)[number]["id"] | "">("");
  const [left, setLeft] = useState(60);
  const [reveal, setReveal] = useState("");
  const [shown, setShown] = useState(false);
  const [note, setNote] = useState("Eine Minute. Wähle und logge ein.");
  const [done, setDone] = useState<"me" | "opponent" | "">("");

  useEffect(() => {
    if (done || shown || reveal) return;
    const timer = setInterval(() => setLeft((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [done, shown, reveal]);

  useEffect(() => {
    if (vsComputer && locked && !themLocked) {
      const wait = 400 + Math.floor(Math.random() * 1200);
      const timer = setTimeout(() => {
        setThemHand(HAND[Math.floor(Math.random() * 3)].id);
        setThemLocked(true);
      }, wait);
      return () => clearTimeout(timer);
    }
  }, [locked, themLocked, vsComputer]);

  useEffect(() => {
    if (done || reveal || shown) return;
    if ((locked && themLocked) || left === 0) uncover();
    // uncover is stable enough for this prototype flow
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, themLocked, left]);

  function uncover() {
    const other = themHand || HAND[Math.floor(Math.random() * 3)].id;
    const mineHand = pick || "";
    setReveal("3");
    window.setTimeout(() => setReveal("2"), 700);
    window.setTimeout(() => setReveal("1"), 1400);
    window.setTimeout(() => {
      setReveal("");
      setShown(true);
      let m = mine;
      let t = theirs;
      if (!mineHand) {
        t += 1;
        setNote("Nicht eingeloggt. Punkt weg.");
      } else if (mineHand === other) setNote("Unentschieden.");
      else if (beats(mineHand, other)) {
        m += 1;
        setNote("Punkt für dich.");
      } else {
        t += 1;
        setNote(`Punkt für ${opponent}.`);
      }
      setMine(m);
      setTheirs(t);
      setThemHand(other);
      if (m >= need || t >= need) setDone(m > t ? "me" : "opponent");
    }, 2100);
  }

  function next() {
    setPick("");
    setLocked(false);
    setThemLocked(false);
    setThemHand("");
    setLeft(60);
    setShown(false);
    setNote("Neue Runde. Eine Minute.");
  }

  function lockThem(hand: (typeof HAND)[number]["id"]) {
    setThemHand(hand);
    setThemLocked(true);
  }

  return (
    <div className="flex flex-col gap-3">
      {startFormat ? <p className="text-sm text-muted">{format}</p> : (
        <div className="flex gap-2">
          {(["Best of 3", "Best of 5"] as const).map((f) => (
            <button key={f} type="button" className={format === f ? "tab tab-on" : "tab"} onClick={() => { setFormat(f); setMine(0); setTheirs(0); setDone(""); next(); }}>{f}</button>
          ))}
        </div>
      )}
      <div className="flex items-end justify-between">
        <p className="font-display text-5xl">{mine}:{theirs}</p>
        <p className="font-display text-3xl text-line">{shown || reveal ? "—" : `0:${String(left).padStart(2, "0")}`}</p>
      </div>
      <p className="min-h-10 text-sm text-muted">{reveal ? "Aufdecken…" : note}</p>
      {reveal ? <p className="text-center font-display text-7xl">{reveal}</p> : null}
      {shown ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-card bg-surface p-3 text-center">
            <p className="text-xs text-muted">Du</p>
            <p className="font-display text-3xl">{HAND.find((h) => h.id === pick)?.label ?? "—"}</p>
          </div>
          <div className="rounded-card bg-surface p-3 text-center">
            <p className="text-xs text-muted">{opponent}</p>
            <p className="font-display text-3xl">{HAND.find((h) => h.id === themHand)?.label ?? "—"}</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {HAND.map((h) => (
              <button key={h.id} type="button" disabled={locked || Boolean(done)} className={`h-14 rounded-card text-sm ${pick === h.id ? "bg-line text-bg" : "bg-surface"}`} onClick={() => setPick(h.id)}>
                {h.label}
              </button>
            ))}
          </div>
          <button type="button" disabled={!pick || locked || Boolean(done)} className="h-12 rounded-card bg-line font-medium text-bg disabled:opacity-40" onClick={() => setLocked(true)}>
            {locked ? "Eingeloggt" : "Einloggen"}
          </button>
          {!vsComputer && !themLocked && locked ? (
            <div className="grid grid-cols-3 gap-2">
              {HAND.map((h) => (
                <button key={h.id} type="button" className="h-12 rounded-card bg-surface text-sm" onClick={() => lockThem(h.id)}>{opponent} {h.label}</button>
              ))}
            </div>
          ) : null}
        </>
      )}
      {shown && !done ? <button type="button" className="h-12 rounded-card bg-surface" onClick={next}>Nächste Runde</button> : null}
      {done ? (
        <button
          type="button"
          className="h-12 rounded-card bg-line font-medium text-bg"
          onClick={() =>
            onSaved({
              sport: "schnick",
              format,
              mode,
              opponentLabel: opponent,
              opponentKey: null,
              score: `${mine}:${theirs}`,
              winner: done,
              aborted: false,
              vsComputer,
              confirmed: true,
            })
          }
        >
          {format} speichern
        </button>
      ) : null}
    </div>
  );
}

const CHESS_TIMES: Record<string, { minutes: number; inc: number; unlimited: boolean }> = {
  "Bullet 1+0": { minutes: 1, inc: 0, unlimited: false },
  "Blitz 3+2": { minutes: 3, inc: 2, unlimited: false },
  "Blitz 5+0": { minutes: 5, inc: 0, unlimited: false },
  "Rapid 10+0": { minutes: 10, inc: 0, unlimited: false },
  "Rapid 15+10": { minutes: 15, inc: 10, unlimited: false },
  "Klassisch 90+30": { minutes: 90, inc: 30, unlimited: false },
  Unbegrenzt: { minutes: 0, inc: 0, unlimited: true },
  Individuell: { minutes: 10, inc: 0, unlimited: false },
};

function Chess({
  opponent,
  vsComputer,
  mode,
  startFormat,
  onSaved,
}: {
  opponent: string;
  vsComputer: boolean;
  mode: "ranked" | "casual";
  startFormat?: string;
  onSaved: Props["onSaved"];
}) {
  const [format, setFormat] = useState(startFormat && CHESS_TIMES[startFormat] ? startFormat : "Blitz 5+0");
  const preset = CHESS_TIMES[format] ?? CHESS_TIMES["Blitz 5+0"];
  const [customMin, setCustomMin] = useState(10);
  const [customInc, setCustomInc] = useState(0);
  const [customFree, setCustomFree] = useState(false);
  const unlimited = format === "Unbegrenzt" || (format === "Individuell" && customFree);
  const minutes = format === "Individuell" ? customMin : preset.minutes;
  const inc = format === "Individuell" ? customInc : preset.inc;
  const [white, setWhite] = useState(minutes * 60);
  const [black, setBlack] = useState(minutes * 60);
  const [pos, setPos] = useState<Pos>(() => startPos());
  const [from, setFrom] = useState<number | null>(null);
  const [note, setNote] = useState("Du spielst Weiß. Tippe eine Figur, dann ein Feld.");
  const [over, setOver] = useState<"me" | "opponent" | "draw" | "">("");
  const moves = useMemo(() => legalMoves(pos), [pos]);
  const targets = from == null ? [] : moves.filter((m) => m.f === from);

  useEffect(() => {
    setWhite(minutes * 60);
    setBlack(minutes * 60);
  }, [format, minutes]);

  useEffect(() => {
    if (over || unlimited) return;
    const timer = setInterval(() => {
      if (pos.t === "w") setWhite((n) => Math.max(0, n - 1));
      else setBlack((n) => Math.max(0, n - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [pos.t, over, unlimited]);

  useEffect(() => {
    if (over || unlimited) return;
    if (white === 0) finish("opponent");
    if (black === 0) finish("me");
  }, [white, black, over, unlimited]);

  function finish(winner: "me" | "opponent" | "") {
    setOver(winner || "draw");
  }

  function clock(next: Pos) {
    if (unlimited) return;
    if (next.t === "b") setWhite((n) => n + inc);
    else setBlack((n) => n + inc);
  }

  function go(next: Pos, said: string) {
    const legal = legalMoves(next);
    clock(next);
    if (!legal.length) {
      setPos(next);
      setNote(inCheck(next) ? (next.t === "b" ? "Schachmatt. Du gewinnst." : "Schachmatt. Du verlierst.") : "Patt.");
      finish(inCheck(next) ? (next.t === "b" ? "me" : "opponent") : "");
      return;
    }
    setPos(next);
    setNote(said);
    if (next.t === "b" && vsComputer && !over) {
      window.setTimeout(() => {
        setPos((current) => {
          if (current.t !== "b") return current;
          const pick = pickComputer(current);
          if (!pick) return current;
          const after = applyMove(current, pick);
          const legalAfter = legalMoves(after);
          if (!legalAfter.length) {
            setNote(inCheck(after) ? "Schachmatt. Du gewinnst." : "Patt.");
            finish(inCheck(after) ? "me" : "");
          } else setNote("Computer hat gezogen.");
          return after;
        });
      }, 350);
    }
  }

  function tap(sq: number) {
    if (over) return;
    if (vsComputer && pos.t === "b") return;
    const chosen = targets.find((m) => m.t === sq);
    if (from != null && chosen) {
      go(applyMove(pos, chosen as Move), pos.t === "w" ? "Schwarz ist am Zug." : "Weiß ist am Zug.");
      setFrom(null);
      return;
    }
    const piece = pos.b[sq];
    if (piece && piece.c === pos.t) setFrom(sq);
    else setFrom(null);
  }

  function show(seconds: number) {
    const m = Math.floor(seconds / 60);
    return `${m}:${String(seconds % 60).padStart(2, "0")}`;
  }

  return (
    <div className="flex flex-col gap-3">
      {startFormat ? <p className="text-sm text-muted">{format}</p> : (
        <div className="flex flex-wrap gap-2">
          {Object.keys(CHESS_TIMES).map((f) => (
            <button key={f} type="button" className={format === f ? "tab tab-on" : "tab"} onClick={() => setFormat(f)}>{f}</button>
          ))}
        </div>
      )}
      {format === "Individuell" ? (
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs text-muted">Minuten
            <input className="field mt-1" type="number" min={0} value={customMin} onChange={(e) => setCustomMin(Math.max(0, Number(e.target.value) || 0))} />
          </label>
          <label className="text-xs text-muted">Inkrement
            <input className="field mt-1" type="number" min={0} value={customInc} onChange={(e) => setCustomInc(Math.max(0, Number(e.target.value) || 0))} />
          </label>
          <button type="button" className={customFree ? "tab tab-on" : "tab"} onClick={() => setCustomFree((v) => !v)}>{customFree ? "Unbegrenzt" : "Mit Uhr"}</button>
        </div>
      ) : null}
      <div className="flex justify-between text-sm">
        <span className={pos.t === "w" ? "text-line" : "text-muted"}>Weiß {unlimited ? "∞" : show(white)}</span>
        <span className={pos.t === "b" ? "text-line" : "text-muted"}>Schwarz {unlimited ? "∞" : show(black)}</span>
      </div>
      <p className="min-h-10 text-sm text-muted">{note}</p>
      <div className="grid grid-cols-8 overflow-hidden rounded-card border border-border">
        {Array.from({ length: 64 }, (_, i) => {
          const r = 7 - Math.floor(i / 8);
          const f = i % 8;
          const sq = r * 8 + f;
          const piece = pos.b[sq];
          const dark = (r + f) % 2 === 1;
          const on = targets.some((m) => m.t === sq) || from === sq;
          return (
            <button
              key={sq}
              type="button"
              onClick={() => tap(sq)}
              className={`grid aspect-square place-items-center text-sm font-semibold ${dark ? "bg-surface" : "bg-bg"} ${on ? "outline outline-2 outline-line" : ""} ${piece?.c === "b" ? "text-line" : "text-fg"}`}
            >
              {piece ? GLYPH[piece.c][piece.k] : ""}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted">K König, D Dame, T Turm, L Läufer, S Springer, B Bauer. Gelb ist Schwarz.</p>
      {over ? (
        <button
          type="button"
          className="h-12 rounded-card bg-line font-medium text-bg"
          onClick={() =>
            onSaved({
              sport: "schach",
              format,
              mode,
              opponentLabel: opponent,
              opponentKey: null,
              score: over === "draw" ? "Remis" : over === "me" ? "Matt" : "Matt verloren",
              winner: over === "draw" ? "" : over,
              aborted: false,
              vsComputer,
              confirmed: true,
            })
          }
        >
          Partie speichern
        </button>
      ) : null}
    </div>
  );
}

function visit(current: number, score: number) {
  if (score < 0 || score > 180) return current;
  const next = current - score;
  if (next < 0 || next === 1) return current;
  return next;
}

const BOARD = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

function wedge(i: number, outer: number, inner: number) {
  const a0 = ((i - 0.5) / 20) * Math.PI * 2 - Math.PI / 2;
  const a1 = ((i + 0.5) / 20) * Math.PI * 2 - Math.PI / 2;
  const p = (a: number, r: number) => [100 + Math.cos(a) * r, 100 + Math.sin(a) * r];
  const [x0, y0] = p(a0, outer);
  const [x1, y1] = p(a1, outer);
  const [x2, y2] = p(a1, inner);
  const [x3, y3] = p(a0, inner);
  return `M ${x0} ${y0} A ${outer} ${outer} 0 0 1 ${x1} ${y1} L ${x2} ${y2} A ${inner} ${inner} 0 0 0 ${x3} ${y3} Z`;
}

function BoardFace({ onHit }: { onHit: (label: string, value: number, n: number) => void }) {
  const [hot, setHot] = useState<string | null>(null);
  const pressed = useRef<{ label: string; value: number; n: number } | null>(null);
  const edge = "#6e747c";

  function grow(id: string, label: string, value: number, n: number, down: boolean) {
    setHot(id);
    if (down) pressed.current = { label, value, n };
  }

  function release() {
    const hit = pressed.current;
    pressed.current = null;
    setHot(null);
    if (hit) onHit(hit.label, hit.value, hit.n);
  }

  function shape(id: string, cx: number, cy: number) {
    const on = hot === id;
    return {
      stroke: edge,
      strokeWidth: 1.2,
      style: {
        transform: on ? `translate(${cx}px, ${cy}px) scale(1.16) translate(${-cx}px, ${-cy}px)` : undefined,
        transition: "transform 120ms ease",
      } as const,
    };
  }

  return (
    <svg
      viewBox="-8 -8 216 216"
      className="mx-auto w-full max-w-[24rem] touch-none"
      onPointerUp={release}
      onPointerCancel={release}
    >
      {BOARD.map((n, i) => {
        const red = i % 2 === 0;
        const mid = (i / 20) * Math.PI * 2 - Math.PI / 2;
        const rings = [
          { id: `d${n}`, outer: 92, inner: 74, fill: red ? "#b42318" : "#1f7a3a", label: `D${n}`, value: n * 2 },
          { id: `s${n}`, outer: 74, inner: 44, fill: red ? "#141910" : "#f3f0e4", label: String(n), value: n },
          { id: `t${n}`, outer: 44, inner: 26, fill: red ? "#b42318" : "#1f7a3a", label: `T${n}`, value: n * 3 },
        ];
        return (
          <g key={n}>
            {rings.map((ring) => {
              const r = (ring.outer + ring.inner) / 2;
              const cx = 100 + Math.cos(mid) * r;
              const cy = 100 + Math.sin(mid) * r;
              return (
                <path
                  key={ring.id}
                  d={wedge(i, ring.outer, ring.inner)}
                  fill={ring.fill}
                  {...shape(ring.id, cx, cy)}
                  onPointerEnter={() => grow(ring.id, ring.label, ring.value, n, false)}
                  onPointerLeave={() => { if (!pressed.current) setHot(null); }}
                  onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grow(ring.id, ring.label, ring.value, n, true); }}
                />
              );
            })}
            <text
              x={100 + Math.cos(mid) * 83}
              y={100 + Math.sin(mid) * 83}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="8"
              fill="#f3f0e4"
              pointerEvents="none"
            >
              {n}
            </text>
          </g>
        );
      })}
      <circle cx="100" cy="100" r="26" fill="#1f7a3a" {...shape("bull", 100, 100)} onPointerEnter={() => grow("bull", "Bull", 25, 25, false)} onPointerLeave={() => { if (!pressed.current) setHot(null); }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grow("bull", "Bull", 25, 25, true); }} />
      <circle cx="100" cy="100" r="11" fill="#b42318" {...shape("dbull", 100, 100)} onPointerEnter={() => grow("dbull", "DBull", 50, 25, false)} onPointerLeave={() => { if (!pressed.current) setHot(null); }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grow("dbull", "DBull", 50, 25, true); }} />
    </svg>
  );
}

function Darts({
  opponent,
  vsComputer,
  mode,
  startFormat,
  onSaved,
}: {
  opponent: string;
  vsComputer: boolean;
  mode: "ranked" | "casual";
  startFormat?: string;
  onSaved: Props["onSaved"];
}) {
  const [format, setFormat] = useState<"501" | "Around the Clock">(startFormat === "Around the Clock" ? "Around the Clock" : "501");
  const clock = format === "Around the Clock";
  const [me, setMe] = useState(501);
  const [them, setThem] = useState(501);
  const [turn, setTurn] = useState<"me" | "them">("me");
  const [hits, setHits] = useState<{ label: string; value: number }[]>([]);
  const [note, setNote] = useState("Tippe jedes Feld, das du getroffen hast. Höchstens drei.");
  const [winner, setWinner] = useState<"me" | "opponent" | "">("");

  function target(n: number) {
    return n >= 21 ? "Bull" : String(n);
  }

  function clockHit(current: number, raw: number) {
    return current === raw || (current === 21 && raw === 25) ? current + 1 : current;
  }

  function addHit(label: string, value: number) {
    if (winner || hits.length >= 3) return;
    setHits((list) => [...list, { label, value }]);
    if (clock) {
      const current = turn === "me" ? me : them;
      const next = clockHit(current, value);
      if (turn === "me") setMe(next);
      else setThem(next);
      setNote(next !== current ? `Getroffen. Weiter ${target(next)}.` : "Daneben.");
      if (next > 21) setWinner(turn === "me" ? "me" : "opponent");
    }
  }

  function commit() {
    if (winner) return;
    if (clock) {
      setHits([]);
      if (turn === "me") {
        setTurn("them");
        if (vsComputer && me <= 21) {
          const cpu = clockHit(them, Math.random() > 0.4 ? them : 0);
          window.setTimeout(() => {
            setThem(cpu);
            if (cpu > 21) setWinner("opponent");
            else setTurn("me");
          }, 400);
        }
      } else setTurn("me");
      return;
    }
    const total = hits.reduce((sum, hit) => sum + hit.value, 0);
    const apply = (current: number) => {
      const next = visit(current, total);
      return next;
    };
    if (turn === "me") {
      const next = apply(me);
      setMe(next);
      setNote(next === me ? "Bust. Stand bleibt." : next === 0 ? "Checkout." : `${total} Punkte.`);
      if (next === 0) setWinner("me");
      else setTurn("them");
      if (next !== 0 && vsComputer) {
        const aim = them <= 160 && them !== 1 && Math.random() > 0.45 ? them : Math.min(them, 20 + Math.floor(Math.random() * 121));
        const cpu = visit(them, aim === 1 ? 0 : aim);
        window.setTimeout(() => {
          setThem(cpu);
          if (cpu === 0) setWinner("opponent");
          else setTurn("me");
        }, 400);
      }
    } else {
      const next = apply(them);
      setThem(next);
      if (next === 0) setWinner("opponent");
      else setTurn("me");
    }
    setHits([]);
  }

  function pick(next: "501" | "Around the Clock") {
    setFormat(next);
    setMe(next === "501" ? 501 : 1);
    setThem(next === "501" ? 501 : 1);
    setTurn("me");
    setWinner("");
    setHits([]);
    setNote("Tippe jedes Feld, das getroffen wurde.");
  }

  return (
    <div className="flex flex-col gap-3">
      {startFormat ? <p className="text-sm text-muted">{format}</p> : (
        <div className="flex gap-2">
          <button type="button" className={format === "501" ? "tab tab-on" : "tab"} onClick={() => pick("501")}>501</button>
          <button type="button" className={clock ? "tab tab-on" : "tab"} onClick={() => pick("Around the Clock")}>Around the Clock</button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <div className={`rounded-card p-3 ${turn === "me" && !winner ? "outline outline-line" : ""} bg-surface`}>
          <p className="text-xs text-muted">Du</p>
          <p className="font-display text-4xl">{clock ? target(me) : me}</p>
        </div>
        <div className={`rounded-card p-3 ${turn === "them" && !winner ? "outline outline-line" : ""} bg-surface`}>
          <p className="text-xs text-muted">{opponent}</p>
          <p className="font-display text-4xl">{clock ? target(them) : them}</p>
        </div>
      </div>
      <p className="min-h-6 text-sm text-muted">{note}</p>
      {!winner && (turn === "me" || !vsComputer) ? (
        <>
          <BoardFace onHit={(label, value, n) => addHit(clock ? String(n) : label, clock ? n : value)} />
          <p className="text-sm">{hits.length ? hits.map((h) => h.label).join(" · ") : "Noch kein Treffer"}</p>
          <div className="flex gap-2">
            <button type="button" className="h-12 flex-1 rounded-card bg-surface" onClick={() => setHits([])}>Zurück</button>
            <button type="button" disabled={!hits.length} className="h-12 flex-1 rounded-card bg-line font-medium text-bg disabled:opacity-40" onClick={commit}>Wurf fertig</button>
          </div>
        </>
      ) : null}
      {winner ? (
        <button
          type="button"
          className="h-12 rounded-card bg-line font-medium text-bg"
          onClick={() =>
            onSaved({
              sport: "darts",
              format,
              mode,
              opponentLabel: opponent,
              opponentKey: null,
              score: clock ? `${target(me)} zu ${target(them)}` : `${501 - me} zu ${501 - them}`,
              winner,
              aborted: false,
              vsComputer,
              confirmed: true,
            })
          }
        >
          {format} speichern
        </button>
      ) : null}
    </div>
  );
}
