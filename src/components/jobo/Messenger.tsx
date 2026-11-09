import { useEffect, useMemo, useRef, useState } from "react";
import { FIGURES } from "@/lib/jobo/catalog";
import { getMailbox, markRead, sendMessage } from "@/lib/jobo/server";
import type { Bootstrap, MailMessage } from "@/lib/jobo/types";

type Peer = { id: string; name: string };

function tag(body: string) {
  const hit = body.match(/^\[\[(invite|lobby|result|counter|valid|ref):(\d+)\]\]\s*/);
  if (!hit) return { kind: "", id: 0, text: body };
  return { kind: hit[1], id: Number(hit[2]), text: body.slice(hit[0].length) };
}

export function Messenger({
  boot,
  startPeer,
  onClose,
  onChange,
  onInvite,
  onAccept,
  onOpenLobby,
  onConfirm,
  onReject,
  onAcceptRef,
  onRate,
}: {
  boot: Bootstrap;
  startPeer: Peer | null;
  onClose: () => void;
  onChange: () => Promise<void>;
  onInvite: (person: Peer) => void;
  onAccept: (id: number) => Promise<void>;
  onOpenLobby: (id: number) => void;
  onConfirm: (id: number) => Promise<void>;
  onReject: (id: number) => Promise<void>;
  onAcceptRef: (id: number) => Promise<void>;
  onRate: (id: number, name: string) => void;
}) {
  const me = `user:${boot.profile.userId}`;
  const [mail, setMail] = useState<MailMessage[]>([]);
  const [peer, setPeer] = useState<Peer | null>(startPeer);
  const [body, setBody] = useState("");
  const seen = useRef<number | null>(null);

  useEffect(() => {
    const newest = mail[mail.length - 1];
    if (!newest) return;
    if (seen.current === null) {
      seen.current = newest.id;
      return;
    }
    if (newest.id === seen.current) return;
    seen.current = newest.id;
    const parsed = tag(newest.body);
    if (parsed.kind === "lobby") onOpenLobby(parsed.id);
  }, [mail, onOpenLobby]);

  async function load() {
    const next = await getMailbox({ data: true });
    setMail(next);
  }

  useEffect(() => {
    let stop = false;
    const pull = () => {
      getMailbox({ data: true }).then((next) => {
        if (!stop) setMail(next);
      });
    };
    pull();
    const timer = setInterval(pull, 4000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, []);

  const threads = useMemo(() => {
    const map = new Map<string, { peer: Peer; last: MailMessage }>();
    for (const message of mail) {
      const id = message.fromId === me ? message.toId : message.fromId;
      const name = message.fromId === me ? message.toName : message.fromName;
      const prev = map.get(id);
      if (!prev || message.id > prev.last.id) map.set(id, { peer: { id, name }, last: message });
    }
    return [...map.values()].sort((a, b) => b.last.id - a.last.id);
  }, [mail, me]);

  const known = new Set(threads.map((t) => t.peer.id));
  const people: Peer[] = [
    ...boot.following,
    ...boot.npcs.map((n) => ({ id: `npc:${n.id}`, name: n.name })),
  ].filter((p) => p.id !== me && !known.has(p.id));
  const uniquePeople = people.filter((p, i) => people.findIndex((q) => q.id === p.id) === i);

  async function open(next: Peer) {
    setPeer(next);
    await markRead({ data: { peerId: next.id } });
    await onChange();
  }

  const openRatings = boot.matches.filter((m) => m.score !== "seed" && !m.rated && !m.vsComputer && (m.status === "closed" || m.status === "aborted" || m.status === "void"));
  const thread = peer ? mail.filter((m) => m.fromId === peer.id || m.toId === peer.id) : [];

  return (
    <div className="fixed inset-y-0 left-1/2 z-40 flex w-full max-w-md -translate-x-1/2 flex-col bg-bg text-fg">
      <div className="flex items-center justify-between px-4 pt-4">
        {peer ? (
          <button type="button" className="text-sm text-muted" onClick={() => setPeer(null)}>Zurück</button>
        ) : (
          <p className="font-display text-3xl">Nachrichten</p>
        )}
        <button type="button" className="text-sm text-muted" onClick={onClose}>Schließen</button>
      </div>
      {peer ? (
        <>
          <p className="px-4 pt-2 font-display text-2xl">{peer.name}</p>
          {boot.checkinVenueId ? (
            <button type="button" className="mx-4 mt-2 h-10 w-fit rounded-card bg-surface px-3 text-sm" onClick={() => onInvite(peer)}>
              Einladen
            </button>
          ) : null}
          <ul className="mt-3 flex-1 space-y-2 overflow-y-auto px-4 pb-4">
            {thread.length ? thread.map((m) => {
              const parsed = tag(m.body);
              const game = boot.matches.find((row) => row.id === parsed.id);
              const answer = game?.opponentKey?.startsWith("npc:") || game?.opponentKey === me;
              return (
                <li key={m.id} className={`max-w-[85%] rounded-card px-3 py-2 text-sm ${m.fromId === me ? "ml-auto bg-line text-bg" : "bg-surface"}`}>
                  <p>{parsed.text}</p>
                  {parsed.kind === "invite" && game?.status === "invited" && answer ? (
                    <button type="button" className="mt-2 h-10 rounded-card bg-bg px-3 text-fg" onClick={() => void onAccept(parsed.id)}>Annehmen</button>
                  ) : null}
                  {parsed.kind === "lobby" && (game?.status === "lobby" || game?.status === "live") ? (
                    <button type="button" className="mt-2 h-10 rounded-card bg-bg px-3 text-fg" onClick={() => onOpenLobby(parsed.id)}>Warteraum</button>
                  ) : null}
                  {parsed.kind === "ref" && game?.status === "lobby" && (game.refereeKey?.startsWith("npc:") || game.refereeKey === me) ? (
                    <button type="button" className="mt-2 h-10 rounded-card bg-bg px-3 text-fg" onClick={() => void onAcceptRef(parsed.id)}>Annehmen</button>
                  ) : null}
                  {parsed.kind === "result" && game?.status === "result" && answer ? (
                    <span className="mt-2 flex gap-2">
                      <button type="button" className="h-10 rounded-card bg-bg px-3 text-fg" onClick={() => void onConfirm(parsed.id)}>Bestätigen</button>
                      <button type="button" className="h-10 rounded-card bg-bg px-3 text-fg" onClick={() => void onReject(parsed.id)}>Ablehnen</button>
                    </span>
                  ) : null}
                  {parsed.kind === "counter" && game?.status === "counter" && game.host ? (
                    <span className="mt-2 flex gap-2">
                      <button type="button" className="h-10 rounded-card bg-bg px-3 text-fg" onClick={() => void onConfirm(parsed.id)}>Bestätigen</button>
                      <button type="button" className="h-10 rounded-card bg-bg px-3 text-fg" onClick={() => void onReject(parsed.id)}>Ablehnen</button>
                    </span>
                  ) : null}
                </li>
              );
            }) : <li className="text-sm text-muted">Noch keine Nachricht.</li>}
          </ul>
          <form
            className="flex gap-2 border-t border-border px-4 py-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const text = body.trim();
              if (!text) return;
              await sendMessage({ data: { toId: peer.id, toName: peer.name, body: text } });
              setBody("");
              await load();
              await markRead({ data: { peerId: peer.id } });
              await onChange();
            }}
          >
            <input className="field" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Nachricht" />
            <button type="submit" disabled={!body.trim()} className="h-12 rounded-card bg-line px-4 text-sm font-medium text-bg disabled:opacity-40">Senden</button>
          </form>
        </>
      ) : (
        <div className="mt-4 flex-1 overflow-y-auto px-4 pb-8">
          <p className="text-xs font-medium tracking-[0.18em] text-line">BEWERTUNGEN</p>
          {openRatings.length ? (
            <ul className="mt-2 space-y-2">
              {openRatings.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => onRate(m.id, m.opponentLabel)} className="flex w-full items-center gap-3 rounded-card bg-surface p-3 text-left">
                    <Face boot={boot} name={m.opponentLabel} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{m.opponentLabel}</span>
                      <span className="block text-xs text-muted">{m.aborted || m.status === "aborted" ? "Abbruch" : m.status === "void" ? "Nichtig" : "Spiel vorbei"} · Bewertung offen</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-muted">Keine offene Bewertung.</p>}
          <p className="mt-6 text-xs font-medium tracking-[0.18em] text-line">NACHRICHTEN</p>
          <ul className="space-y-2">
            {threads.map((t) => (
              <li key={t.peer.id}>
                <button type="button" onClick={() => void open(t.peer)} className="flex w-full items-center gap-3 rounded-card bg-surface p-3 text-left">
                  <Face boot={boot} name={t.peer.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{t.peer.name}</span>
                    <span className="block truncate text-xs text-muted">{tag(t.last.body).text}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted">Neu schreiben</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {uniquePeople.map((p) => (
              <button key={p.id} type="button" className="tab" onClick={() => void open(p)}>
                {p.name.split(" ")[0]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Face({ boot, name }: { boot: Bootstrap; name: string }) {
  const npc = boot.npcs.find((n) => n.name === name);
  const src = name === boot.profile.displayName
    ? FIGURES.find((f) => f.id === boot.profile.figureId)?.src
    : FIGURES.find((f) => f.id === npc?.figureId)?.src;
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-bg text-xs">
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : name.slice(0, 1)}
    </span>
  );
}
