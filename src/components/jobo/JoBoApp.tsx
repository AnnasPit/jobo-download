import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { House, LogOut, MessageCircle, MessagesSquare, Settings, Trophy, Users } from "lucide-react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { DEMO_POSITION, FIGURES, SPORTS, TEAM_FORMATS, haversine, scoreRule, sportLabel, teamSports } from "@/lib/jobo/catalog";
import {
  addTeammate,
  createTeam,
  getBootstrap,
  inviteMatch,
  setLobbySetup,
  logTeamMatch,
  rejectResult,
  counterResult,
  saveMatch,
  saveRating,
  setCheckin,
  setDisplayName,
  setFigure,
  setFollow,
  setLive,
  setTeamRole,
  setTeamLogo,
  setTeamName,
  setTeamRecruit,
  submitResult,
  acceptInvite,
  abortLobby,
  confirmResult,
  inviteReferee,
  acceptRefPlayer,
  createPoll,
  votePoll,
  listPolls,
  sendMessage,
  setReady,
  startGame,
  acceptReferee,
} from "@/lib/jobo/server";
import type { Bootstrap, MatchInput, Npc, Team } from "@/lib/jobo/types";
import { Games } from "@/components/jobo/Games";
import { MapMenu } from "@/components/jobo/MapMenu";
import { Messenger } from "@/components/jobo/Messenger";
import { Minimap } from "@/components/jobo/Minimap";
import { JoinSheet, QrSheet } from "@/components/jobo/QrSheet";
import { Social } from "@/components/jobo/Social";
import type { QrPerson } from "@/lib/jobo/qr";

type View = "lobby" | "play" | "social" | "ranks" | "teams" | "settings" | "garten";

export function JoBoApp() {
  const { user } = useCurrentUserState();
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("lobby");
  const [liquid, setLiquid] = useState(0);
  function go(next: View) {
    if (next === view) return;
    setLiquid((n) => n + 1);
    setView(next);
  }
  const [pos, setPos] = useState({ ...DEMO_POSITION, real: false });
  const [rival, setRival] = useState<Npc | null>(null);
  const [rivalKey, setRivalKey] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [profileLookup, setProfileLookup] = useState(false);
  const [rate, setRate] = useState<{ id: number; name: string } | null>(null);
  const [correct, setCorrect] = useState<{ id: number; sport: string; format: string; name: string } | null>(null);
  const [overlap, setOverlap] = useState<string[] | null>(null);
  const [figuresOpen, setFiguresOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [mailOpen, setMailOpen] = useState(false);
  const [mailPeer, setMailPeer] = useState<{ id: string; name: string } | null>(null);
  const [lobbyId, setLobbyId] = useState<number | null>(null);
  const [teamLobby, setTeamLobby] = useState(false);
  const [playReady, setPlayReady] = useState(false);
  const [playSport, setPlaySport] = useState<string | null>(null);
  const [fairOpen, setFairOpen] = useState(false);
  const [skillOpen, setSkillOpen] = useState(false);
  const [locMode, setLocMode] = useState<"demo" | "gps">("demo");
  const [streamRoom, setStreamRoom] = useState(false);

  async function refresh() {
    if (!user) return;
    const next = await getBootstrap({ data: user.displayName ?? "Spieler" });
    setBoot(next);
  }

  useEffect(() => {
    if (!user) return;
    let gone = false;
    getBootstrap({ data: user.displayName ?? "Spieler" })
      .then((next) => {
        if (!gone) setBoot(next);
      })
      .catch((err: unknown) => {
        if (!gone) setError(err instanceof Error ? err.message : "Laden fehlgeschlagen");
      });
    return () => {
      gone = true;
    };
  }, [user]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem("jobo-loc") === "gps") setLocMode("gps");
  }, []);

  useEffect(() => {
    if (locMode === "demo") {
      setPos({ ...DEMO_POSITION, real: false });
      return;
    }
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude, real: true }),
      () => undefined,
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  }, [locMode]);

  const here = useMemo(() => {
    if (!boot) return [];
    return boot.venues.filter((v) => haversine(pos, v) <= v.radiusM);
  }, [boot, pos]);

  async function checkIn(venueId: string) {
    try {
      await setCheckin({ data: venueId });
      await refresh();
      setOverlap(null);
      setMapOpen(false);
      setView("play");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check-in fehlgeschlagen");
    }
  }

  async function onCheckin() {
    if (here.length === 1) await checkIn(here[0].id);
    else if (here.length > 1) setOverlap(here.map((v) => v.id));
  }

  async function finishMatch(input: Omit<MatchInput, "place" | "partnerLabel"> & { place?: string; partnerLabel?: string | null }) {
    const id = await saveMatch({
      data: {
        partnerLabel: null,
        ...input,
        place: input.place ?? boot?.checkinVenueId ?? "zuhause",
      },
    });
    await refresh();
    setRival(null);
    if (!input.vsComputer) setRate({ id, name: input.opponentLabel });
    else setView("ranks");
  }

  function openRival(person: QrPerson) {
    if (!boot?.checkinVenueId) return;
    const npc = boot.npcs.find((n) => `npc:${n.id}` === person.id);
    setRival(
      npc ?? {
        id: person.id,
        venueId: boot.checkinVenueId,
        name: person.name,
        figureId: "nova",
        fairplay: 0,
        skill: 0,
        votes: 0,
        live: false,
        sport: "",
      },
    );
    setRivalKey(person.id);
    setView("play");
  }

  if (!boot) {
    return (
      <main className="grid min-h-screen place-items-center bg-bg px-6 text-fg">
        <p className="font-display text-3xl">{error || "JoBo"}</p>
      </main>
    );
  }

  const figure = FIGURES.find((f) => f.id === boot.profile.figureId);
  const myTeam = boot.teams.find((t) => t.mine) ?? boot.teams.find((t) => t.members.some((m) => m.personKey === `user:${boot.profile.userId}`)) ?? null;
  const venue = boot.venues.find((v) => v.id === boot.checkinVenueId) ?? null;
  const openRate = boot.matches.find((m) => m.score !== "seed" && !m.rated && !m.vsComputer && (m.status === "closed" || m.status === "aborted" || m.status === "void"));
  const lobby = boot.matches.find((m) => m.id === lobbyId) ?? null;
  let myWins = 0;
  let myLosses = 0;
  for (const game of boot.matches) {
    const aborted = game.aborted || game.status === "aborted" || game.status === "void";
    if (aborted || game.vsComputer || !game.winner || game.status !== "closed") continue;
    const won = game.host ? game.winner === "me" : game.winner === "opponent";
    if (won) myWins += 1;
    else myLosses += 1;
  }
  const myDecided = myWins + myLosses;
  const myRate = myDecided ? Math.round((myWins / myDecided) * 100) : 0;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg text-fg">
      {view === "lobby" ? (
        <section key={liquid} className="liquid-enter relative h-screen overflow-hidden">
          <header className="relative z-10 flex items-center gap-3 px-4 pt-4">
            <Minimap here={pos} venues={boot.venues} real={pos.real} onOpen={() => setMapOpen(true)} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Led compact label="Skill" value={boot.profile.skill} known={boot.profile.votes > 0} color="#2ec8ff" onClick={() => setSkillOpen(true)} />
              <Led compact label="Fairplay" value={boot.profile.fairplay} known={boot.profile.votes > 0} color="#3dff7a" onClick={() => setFairOpen(true)} />
              <Led compact label="Winrate" value={myRate} known={myDecided > 0} color="#ff5a2a" onClick={() => { setProfileLookup(true); setProfileName(boot.profile.displayName); }} />
            </div>
          </header>
          <button
            type="button"
            onClick={() => { setPlayReady(false); go("play"); }}
            className="absolute right-4 bottom-24 z-10 grid h-16 w-16 place-items-center rounded-full bg-line text-xs font-semibold text-bg"
          >
            Raum
          </button>
          {myTeam ? (
            <button type="button" onClick={() => go("teams")} className="absolute left-4 bottom-24 z-10" aria-label={myTeam.name}>
              <Crest logo={myTeam.logo} name={myTeam.name} />
            </button>
          ) : null}
        </section>
      ) : null}
      {skillOpen ? (
        <Sheet title="Skill" onClose={() => setSkillOpen(false)}>
          <p className="text-sm text-muted">Letzte Skill-Werte und das Spiel dazu.</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-medium">Skill</th>
                <th className="py-2 font-medium">Von</th>
                <th className="py-2 font-medium">Spiel</th>
              </tr>
            </thead>
            <tbody>
              {boot.votes.length ? boot.votes.map((vote) => (
                <tr key={vote.id} className="border-t border-border">
                  <td className="py-3">{vote.skill}</td>
                  <td>{vote.fromName}</td>
                  <td className="text-muted">{vote.sport ? `${sportLabel(vote.sport)} · ${vote.format}` : "–"}{vote.score ? ` · ${vote.score}` : ""} gegen {vote.fromName}</td>
                </tr>
              )) : (
                <tr>
                  <td className="py-3 text-muted" colSpan={3}>Noch kein Skill-Wert.</td>
                </tr>
              )}
            </tbody>
          </table>
        </Sheet>
      ) : null}
      {fairOpen ? (
        <Sheet title="Fairplay" onClose={() => setFairOpen(false)}>
          <p className="text-sm text-muted">
            Schnitt aus {boot.votes.length} {boot.votes.length === 1 ? "Bewertung" : "Bewertungen"}.
            {boot.profile.votes ? ` Fairplay ${boot.profile.fairplay} · Skill ${boot.profile.skill}.` : ""}
          </p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-medium">Von</th>
                <th className="py-2 font-medium">Fair</th>
                <th className="py-2 font-medium">Skill</th>
                <th className="py-2 font-medium">gg?</th>
              </tr>
            </thead>
            <tbody>
              {boot.votes.length ? boot.votes.map((vote) => (
                <tr key={vote.id} className="border-t border-border">
                  <td className="py-3">{vote.fromName}</td>
                  <td>{vote.fairplay}</td>
                  <td>{vote.skill}</td>
                  <td className="text-muted">{vote.comment}</td>
                </tr>
              )) : (
                <tr>
                  <td className="py-3 text-muted" colSpan={4}>Noch keine Bewertung.</td>
                </tr>
              )}
            </tbody>
          </table>
        </Sheet>
      ) : null}

      {view === "play" && !playReady ? (
        <div key={liquid} className="liquid-enter px-4 pt-6 pb-28">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-4xl">Vorzimmer</h1>
            <button type="button" className="text-sm text-muted" onClick={() => go("lobby")}>Zurück</button>
          </div>
          <p className="mt-2 text-sm text-muted">Nahe Spielplätze. Check-in nur in Reichweite.</p>
          <div className="mt-4 space-y-2">
            {boot.venues.map((v) => {
              const near = haversine(pos, v) <= v.radiusM;
              const count = boot.npcs.filter((n) => n.venueId === v.id).length;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={!near}
                  onClick={() => { void checkIn(v.id); setPlayReady(true); }}
                  className={`w-full rounded-card px-4 py-3 text-left ${near ? "bg-surface" : "bg-surface/50 text-muted"}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{v.name}</span>
                    <span className="text-xs">{near ? "in Reichweite" : "zu weit"}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{v.sports} · {count} Spieler</p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {view === "play" && playReady ? (
        <div key={liquid} className="liquid-enter">
        <Play
          boot={boot}
          venueId={venue?.id ?? null}
          canCheckin={here.length > 0}
          onCheckin={() => void onCheckin()}
          onAvatar={() => undefined}
          onLeave={async () => {
            await setCheckin({ data: null });
            await refresh();
          }}
          onPick={(npc, team) => {
            void (async () => {
              const id = await inviteMatch({
                data: {
                  sport: "offen",
                  format: "offen",
                  mode: "casual",
                  place: venue?.id ?? "",
                  opponentLabel: npc.name,
                  opponentKey: `npc:${npc.id}`,
                  partnerLabel: null,
                },
              });
              await refresh();
              if (id) {
                setTeamLobby(Boolean(team));
                setLobbyId(id);
              }
            })();
          }}
          onScan={(person, sport) => {
            setPlaySport(sport);
            openRival(person);
          }}
          onFollow={async (person) => {
            await setFollow({ data: { id: person.id, name: person.name, on: true } });
            await refresh();
          }}
          onLive={async (filming) => {
            await setLive({ data: { filming, sport: venue?.sports.split(",")[0] ?? "" } });
            await refresh();
          }}
          onMessage={(person) => {
            setMailPeer(person);
            setMailOpen(true);
          }}
          ratingOpen={Boolean(openRate)}
          onSaved={(input) => void finishMatch({ ...input, place: venue?.id ?? "zuhause" })}
          onProfile={setProfileName}
        />
        </div>
      ) : null}

      {view === "social" ? (
        <div key={liquid} className="liquid-enter">
        <Social
          boot={boot}
          onChange={refresh}
          onChallenge={openRival}
          onProfile={setProfileName}
          onLive={async (on) => {
            await setLive({ data: { filming: on, sport: boot.checkinVenueId ? boot.venues.find((v) => v.id === boot.checkinVenueId)?.sports.split(",")[0] ?? "" : "" } });
            await refresh();
          }}
        />
        </div>
      ) : null}
      {view === "ranks" ? <div key={liquid} className="liquid-enter"><Ranks boot={boot} onProfile={setProfileName} onChange={refresh} /></div> : null}
      {view === "teams" ? <div key={liquid} className="liquid-enter"><Teams boot={boot} here={pos} onChange={refresh} onProfile={setProfileName} /></div> : null}
      {view === "garten" ? (
        <div key={liquid} className="liquid-enter px-4 pt-6 pb-28">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-4xl">Garten</h1>
            <button type="button" className="text-sm text-muted" onClick={() => go("lobby")}>Zurück</button>
          </div>
          <p className="mt-2 text-sm text-muted">Würfel platzieren. Inventar unten.</p>
          <GartenGrid />
        </div>
      ) : null}
      {view === "settings" ? (
        <div key={liquid} className="liquid-enter">
        <SettingsView
          boot={boot}
          locMode={locMode}
          onLoc={(mode) => {
            setLocMode(mode);
            localStorage.setItem("jobo-loc", mode);
          }}
          onName={async (name) => {
            await setDisplayName({ data: name });
            await refresh();
          }}
        />
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setMailOpen(true)}
        className="fixed bottom-20 left-[max(1rem,calc(50%-13rem))] z-30 grid h-14 w-14 place-items-center rounded-full bg-line text-bg"
        aria-label="Nachrichten"
      >
        <MessageCircle size={22} />
        {boot.unread > 0 ? (
          <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-bg px-1 text-xs text-line">{boot.unread}</span>
        ) : null}
      </button>

      <nav className="fixed bottom-0 left-1/2 grid w-full max-w-md -translate-x-1/2 grid-cols-5 border-t border-border bg-bg">
        {(
          [
            ["lobby", "Lobby", House],
            ["social", "Social", MessagesSquare],
            ["ranks", "Ränge", Trophy],
            ["teams", "Team", Users],
            ["settings", "Setup", Settings],
          ] as const
        ).map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => go(id)} className={`grid h-16 place-items-center gap-1 text-xs ${view === id ? "text-line" : "text-muted"}`}>
            <Icon size={18} />
            {label}
          </button>
        ))}
      </nav>

      {mailOpen ? (
        <Messenger
          boot={boot}
          startPeer={mailPeer}
          onClose={() => { setMailOpen(false); setMailPeer(null); }}
          onChange={refresh}
          onInvite={(person) => {
            if (!boot.checkinVenueId) return;
            const npc = boot.npcs.find((n) => `npc:${n.id}` === person.id);
            setRival(npc ?? { id: person.id, venueId: boot.checkinVenueId, name: person.name, figureId: "nova", fairplay: 0, skill: 0, votes: 0, live: false, sport: "" });
            setRivalKey(person.id);
            setMailOpen(false);
            setView("play");
          }}
          onAccept={async (id) => {
            const ok = await acceptInvite({ data: id });
            await refresh();
            if (ok) {
              setMailOpen(false);
              setLobbyId(id);
            }
          }}
          onOpenLobby={(id) => {
            setMailOpen(false);
            setLobbyId(id);
          }}
          onConfirm={async (id) => {
            const name = await confirmResult({ data: id });
            await refresh();
            setLobbyId(null);
            if (name) setRate({ id, name });
          }}
          onReject={async (id) => {
            const game = boot.matches.find((m) => m.id === id);
            const outcome = await rejectResult({ data: id });
            await refresh();
            if (outcome === "correct" && game) setCorrect({ id, sport: game.sport, format: game.format, name: game.opponentLabel });
            else if (outcome) setRate({ id, name: outcome });
          }}
          onAcceptRef={async (id) => {
            const ok = await acceptReferee({ data: id });
            await refresh();
            if (ok) {
              setMailOpen(false);
              setLobbyId(id);
            }
          }}
          onRate={(id, name) => {
            setMailOpen(false);
            setRate({ id, name });
          }}
        />
      ) : null}
      {mapOpen ? <MapMenu here={pos} venues={boot.venues} onClose={() => setMapOpen(false)} onCheckin={(id) => void checkIn(id)} /> : null}

      {overlap ? (
        <Sheet onClose={() => setOverlap(null)} title="Welcher Platz?">
          {boot.venues
            .filter((v) => overlap.includes(v.id))
            .map((v) => (
              <button key={v.id} type="button" className="h-12 w-full rounded-card bg-surface text-left px-4" onClick={() => void checkIn(v.id)}>
                {v.name}
              </button>
            ))}
        </Sheet>
      ) : null}

      {lobby ? (
        <Room
          boot={boot}
          match={lobby}
          teamMode={teamLobby}
          filming={boot.filming}
          onLive={async (on) => {
            await setLive({ data: { filming: on, sport: lobby.sport || "" } });
            await refresh();
          }}
          onClose={() => setLobbyId(null)}
          onSetup={async (sport, format, mode) => {
            await setLobbySetup({ data: { matchId: lobby.id, sport, format, mode } });
            await refresh();
          }}
          onInviteMore={async (npc) => {
            const key = npc.id.startsWith("user:") || npc.id.startsWith("npc:") ? npc.id : `npc:${npc.id}`;
            await inviteMatch({
              data: {
                sport: lobby.sport || "offen",
                format: lobby.format || "offen",
                mode: lobby.mode === "ranked" ? "ranked" : "casual",
                place: venue?.id ?? "",
                opponentLabel: npc.name,
                opponentKey: key,
                partnerLabel: null,
              },
            });
            await refresh();
          }}
          onAccept={async () => {
            await acceptInvite({ data: lobby.id });
            await refresh();
          }}
          onReady={async (who) => {
            await setReady({ data: { matchId: lobby.id, who } });
            await refresh();
          }}
          onReferee={async (key, name) => {
            await inviteReferee({ data: { matchId: lobby.id, key, name } });
            await refresh();
          }}
          onAcceptRef={async () => {
            await acceptRefPlayer({ data: lobby.id });
            await refresh();
          }}
          onStart={async () => {
            await startGame({ data: lobby.id });
            await setLive({ data: { filming: true, sport: lobby.sport } });
            await refresh();
          }}
          onSend={async (score, winner) => {
            const ok = await submitResult({ data: { matchId: lobby.id, score, winner } });
            const peer = lobby.opponentKey ? { id: lobby.opponentKey, name: lobby.opponentLabel } : null;
            await refresh();
            setLobbyId(null);
            if (ok && peer) {
              setMailPeer(peer);
              setMailOpen(true);
            }
          }}
          onAbort={async () => {
            const name = await abortLobby({ data: lobby.id });
            await refresh();
            setLobbyId(null);
            if (name) setRate({ id: lobby.id, name });
          }}
          onOpenLobby={(id) => setLobbyId(id)}
        />
      ) : null}
      {correct ? (
        <Sheet title="Korrektur" onClose={() => setCorrect(null)}>
          <ScorePad
            sport={correct.sport}
            format={correct.format}
            onSend={async (score, winner) => {
              await counterResult({ data: { matchId: correct.id, score, winner } });
              setCorrect(null);
              await refresh();
            }}
          />
        </Sheet>
      ) : null}
      {profileName ? (
        <ProfileView
          boot={boot}
          name={profileName}
          startOpen={profileLookup}
          onClose={() => { setProfileName(null); setProfileLookup(false); }}
          onFollow={async (id, name, on) => {
            await setFollow({ data: { id, name, on } });
            await refresh();
          }}
        />
      ) : null}
      {rate ? (
        <RateDialog
          name={rate.name}
          onLater={() => {
            setRate(null);
            setMailOpen(true);
          }}
          onSubmit={async (fairplay, skill, comment) => {
            await saveRating({ data: { matchId: rate.id, fairplay, skill, comment } });
            setRate(null);
            await refresh();
          }}
        />
      ) : null}
      {boot.filming && !streamRoom ? (
        <StreamDock
          figure={figure?.src}
          name={boot.profile.displayName}
          sport={boot.live.find((l) => l.name === boot.profile.displayName)?.sport ?? ""}
          onOpen={() => setStreamRoom(true)}
          onStop={async () => {
            await setLive({ data: { filming: false, sport: "" } });
            setStreamRoom(false);
            await refresh();
          }}
        />
      ) : null}
      {boot.filming && streamRoom ? (
        <StreamRoom
          boot={boot}
          figure={figure?.src}
          sport={boot.live.find((l) => l.name === boot.profile.displayName)?.sport ?? ""}
          venue={boot.venues.find((v) => v.id === boot.checkinVenueId)?.name ?? ""}
          onClose={() => setStreamRoom(false)}
          onStop={async () => {
            await setLive({ data: { filming: false, sport: "" } });
            setStreamRoom(false);
            await refresh();
          }}
        />
      ) : null}
    </main>
  );
}

function StreamDock({
  figure,
  name,
  sport,
  onOpen,
  onStop,
}: {
  figure: string | undefined;
  name: string;
  sport: string;
  onOpen: () => void;
  onStop: () => void;
}) {
  const [pos, setPos] = useState({ x: 16, y: 110 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  return (
    <div
      className="fixed z-[80] w-40 overflow-hidden rounded-card border border-line bg-bg shadow-[0_0_24px_rgba(231,255,106,0.25)]"
      style={{ left: pos.x, top: pos.y }}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX - pos.x, y: e.clientY - pos.y, moved: false };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        drag.current.moved = true;
        setPos({ x: Math.max(8, e.clientX - drag.current.x), y: Math.max(8, e.clientY - drag.current.y) });
      }}
      onPointerUp={() => { drag.current = null; }}
      onDoubleClick={onOpen}
    >
      <div className="relative h-24 bg-surface">
        {figure ? <img src={figure} alt="" className="h-full w-full object-cover object-top" /> : null}
        <span className="absolute top-2 left-2 rounded-full bg-line px-2 py-0.5 text-[10px] font-semibold text-bg">LIVE</span>
        <button type="button" className="absolute top-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-bg/80 text-xs" onClick={(e) => { e.stopPropagation(); onStop(); }} aria-label="Live beenden">×</button>
      </div>
      <div className="px-2 py-1.5">
        <p className="truncate text-xs font-medium">{name}</p>
        <p className="truncate text-[10px] text-muted">{sportLabel(sport) || "Dein Stream"}</p>
      </div>
    </div>
  );
}

function StreamRoom({
  boot,
  figure,
  sport,
  venue,
  onClose,
  onStop,
}: {
  boot: Bootstrap;
  figure: string | undefined;
  sport: string;
  venue: string;
  onClose: () => void;
  onStop: () => void;
}) {
  const [chat, setChat] = useState([
    { id: 1, name: "Lina", text: "bin da" },
    { id: 2, name: "Sara", text: "zeig mal den platz" },
  ]);
  const [text, setText] = useState("");
  const viewers = Math.max(3, boot.followers.length + 2);
  return (
    <div className="fixed inset-0 z-[90] mx-auto flex w-full max-w-md flex-col bg-bg text-fg">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="rounded-full bg-line px-2 py-0.5 text-[10px] font-semibold text-bg">LIVE</span>
        <p className="flex-1 truncate font-medium">{boot.profile.displayName}</p>
        <span className="text-xs text-muted">{viewers} Zuschauer</span>
        <button type="button" className="h-9 rounded-card bg-surface px-3 text-sm" onClick={onClose}>Zu</button>
      </header>
      <div className="relative h-52 bg-surface">
        {figure ? <img src={figure} alt="" className="h-full w-full object-cover object-top" /> : null}
        <p className="absolute bottom-2 left-2 rounded-full bg-bg/80 px-2 py-1 text-xs">{sportLabel(sport) || "Live"}{venue ? ` · ${venue}` : ""}</p>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-3 border-b border-border px-4 py-3">
        <div>
          <p className="font-display text-2xl leading-none">{boot.profile.displayName}</p>
          <p className="mt-1 text-xs text-muted">{boot.followers.length} Follower · Skill {boot.profile.skill} · Fairplay {boot.profile.fairplay}</p>
        </div>
        <button type="button" className="h-10 rounded-card bg-surface px-3 text-sm" onClick={onStop}>Live aus</button>
      </div>
      <ul className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
        {chat.map((line) => (
          <li key={line.id} className="text-sm"><span className="text-line">{line.name}</span> {line.text}</li>
        ))}
      </ul>
      <form
        className="flex gap-2 border-t border-border px-4 py-3"
        onSubmit={(e) => {
          e.preventDefault();
          const next = text.trim();
          if (!next) return;
          setChat((list) => [...list, { id: Date.now(), name: boot.profile.displayName, text: next }]);
          setText("");
        }}
      >
        <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Im Live-Chat schreiben" />
        <button type="submit" className="h-12 rounded-card bg-line px-4 text-sm font-medium text-bg">Senden</button>
      </form>
    </div>
  );
}

const LOGO_COLORS = [
  { id: "lime", hex: "#e7ff6a" },
  { id: "cyan", hex: "#2ec8ff" },
  { id: "orange", hex: "#ff5a2a" },
  { id: "ink", hex: "#f3f0e4" },
  { id: "violet", hex: "#c084fc" },
] as const;

function parseLogo(logo: string, name: string) {
  const [color, mark] = logo.split("|");
  return {
    hex: LOGO_COLORS.find((c) => c.id === color)?.hex ?? "#e7ff6a",
    mark: mark || name.slice(0, 2).toUpperCase(),
  };
}

function teamOf(boot: Bootstrap, personKey: string, name: string) {
  return boot.teams.find((t) => t.members.some((m) => m.personKey === personKey || m.name === name)) ?? null;
}

const CRESTS = [
  { id: "lion", src: "/crests/lion.jpg" },
  { id: "eagle", src: "/crests/eagle.jpg" },
  { id: "wolf", src: "/crests/wolf.jpg" },
] as const;

function crestSrc(logo: string) {
  const id = logo.startsWith("crest:") ? logo.slice(6) : "";
  return CRESTS.find((c) => c.id === id)?.src;
}

function Crest({ logo, name, large }: { logo: string; name: string; large?: boolean }) {
  const src = crestSrc(logo);
  if (src) {
    return <img src={src} alt={name} className={large ? "h-24 w-20 rounded-card object-cover" : "h-16 w-14 rounded-card object-cover"} />;
  }
  const { hex, mark } = parseLogo(logo, name);
  return (
    <span
      className={large ? "grid h-24 w-20 place-items-center font-display text-2xl" : "grid h-16 w-14 place-items-center font-display text-lg"}
      style={{
        clipPath: "polygon(8% 0, 92% 0, 100% 18%, 100% 78%, 50% 100%, 0 78%, 0 18%)",
        background: hex,
        color: "#141910",
      }}
    >
      {mark}
    </span>
  );
}

function Sheet({ title, onClose, children, locked, onBackdrop, center }: { title: string; onClose?: () => void; children: ReactNode; locked?: boolean; onBackdrop?: () => void; center?: boolean }) {
  return (
    <div className={`fixed inset-0 z-40 flex justify-center bg-bg/80 ${center ? "items-center p-4" : "items-end"}`} onClick={onBackdrop}>
      <div className={`max-h-[82vh] w-full max-w-md space-y-3 overflow-y-auto bg-surface p-4 ${center ? "rounded-card" : "rounded-t-card pb-8"}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <p className="font-display text-xl">{title}</p>
          {locked || !onClose ? null : (
            <button type="button" onClick={onClose} className="h-11 px-3 text-sm text-muted">
              Schließen
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

function Play({
  boot,
  venueId,
  canCheckin,
  onCheckin,
  onAvatar,
  onLeave,
  onPick,
  onLive,
  onMessage,
  onSaved,
  onScan,
  onFollow,
  ratingOpen,
  onProfile,
}: {
  boot: Bootstrap;
  venueId: string | null;
  canCheckin: boolean;
  onCheckin: () => void;
  onAvatar: () => void;
  onLeave: () => void;
  onPick: (npc: Npc, team?: boolean) => void;
  onLive: (on: boolean) => void;
  onMessage: (person: { id: string; name: string }) => void;
  onSaved: (input: Omit<MatchInput, "place" | "partnerLabel"> & { partnerLabel?: string | null }) => void;
  onScan: (person: QrPerson, sport: string) => void;
  onFollow: (person: QrPerson) => Promise<void>;
  ratingOpen: boolean;
  onProfile: (name: string) => void;
}) {
  const venue = boot.venues.find((v) => v.id === venueId) ?? null;
  const people = venue ? boot.npcs.filter((n) => n.venueId === venue.id) : [];
  const offered = new Set(venue?.sports.split(",") ?? []);
  const [picked, setPicked] = useState<string | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [mode, setMode] = useState<"ranked" | "casual" | null>(null);
  const [invited, setInvited] = useState<Npc[]>([]);
  const [solo, setSolo] = useState<"home" | "pc" | null>(null);
  const [qr, setQr] = useState<QrPerson | null>(null);
  const [bio, setBio] = useState<Npc | null>(null);
  const [park, setPark] = useState<"spieler" | "teams">("spieler");
  const me = { id: `user:${boot.profile.userId}`, name: boot.profile.displayName };
  const figure = FIGURES.find((f) => f.id === boot.profile.figureId);
  const home = picked === "schnick" || picked === "schach" || picked === "darts" ? picked : null;
  const formats = SPORTS.find((s) => s.id === picked)?.formats ?? [];
  const busy = ratingOpen || boot.matches.some((m) => m.host && (m.status === "invited" || m.status === "lobby" || m.status === "live"));
  const ready = Boolean(picked && format && mode);
  function ratingOf(n: Npc) {
    if (!picked) return n.skill;
    const modes = format ? [format] : ((SPORTS.find((s) => s.id === picked)?.formats ?? []) as readonly string[]);
    const court = venue
      ? boot.scopes
          .filter((r) => r.playerKey === `npc:${n.id}` && modes.includes(r.format) && r.scope === "court" && r.scopeId === venue.id)
          .sort((a, b) => b.rating - a.rating)[0]
      : undefined;
    if (court) return court.rating;
    const best = boot.board
      .filter((r) => r.playerKey === `npc:${n.id}` && modes.includes(r.format))
      .sort((a, b) => b.rating - a.rating)[0];
    return best?.rating ?? n.skill;
  }
  const sorted = [...people].sort((a, b) => ratingOf(b) - ratingOf(a));
  function invite(n: Npc, team = false) {
    setInvited((list) => (list.some((p) => p.id === n.id) ? list : [...list, n]));
    onPick(n, team);
  }
  return (
    <section className="px-4 pt-5 pb-28">
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate font-display text-4xl leading-none">{venue?.name ?? "Noch kein Platz"}</h1>
        <div className="flex shrink-0 gap-2">
          {venue ? (
            <button type="button" onClick={onLeave} className="grid h-11 w-11 place-items-center rounded-full bg-surface" aria-label="Auschecken">
              <LogOut size={18} />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canCheckin}
              onClick={onCheckin}
              className={`grid h-11 w-11 place-items-center rounded-full ${canCheckin ? "checkin bg-line text-bg" : "bg-surface text-muted"}`}
              aria-label="Check-in"
            >
              <LogOut size={18} className="rotate-180" />
            </button>
          )}
          <button type="button" className="h-11 rounded-card bg-surface px-3 text-sm" onClick={() => setQr(me)}>QR</button>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-1 rounded-card bg-surface p-1">
        <button type="button" className={`h-11 rounded-card text-sm font-medium ${park === "spieler" ? "bg-line text-bg" : "text-muted"}`} onClick={() => setPark("spieler")}>Spieler</button>
        <button type="button" className={`h-11 rounded-card text-sm font-medium ${park === "teams" ? "bg-line text-bg" : "text-muted"}`} onClick={() => setPark("teams")}>Team Park</button>
      </div>
      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2">
        {(park === "teams" ? teamSports() : SPORTS).map((sport) => {
          const active = picked === sport.id;
          const here = offered.has(sport.id);
          return (
            <button
              key={sport.id}
              type="button"
              disabled={!venue}
              onClick={() => { setPicked(sport.id); setFormat(sport.formats[0] ?? null); }}
              className="flex h-16 w-20 shrink-0 items-center justify-center text-2xl disabled:opacity-40"
              style={{
                clipPath: "polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)",
                background: active ? "#e7ff6a" : "#1c2418",
                opacity: venue && !here && park !== "teams" ? 0.45 : undefined,
              }}
              aria-label={sport.label}
            >
              {sport.emoji}
            </button>
          );
        })}
      </div>
      {venue && picked && park === "spieler" ? (
        <div className="mt-2 flex gap-2 overflow-x-auto">
          {formats.map((item) => (
            <button key={item} type="button" className={format === item ? "tab tab-on shrink-0" : "tab shrink-0"} onClick={() => setFormat(item)}>{item}</button>
          ))}
        </div>
      ) : null}
      {!venue ? (
        <p className="mt-4 text-sm text-muted">{canCheckin ? "Check-in leuchtet. Erst dann sortieren und einladen." : "Check-in nur auf einem Spielplatz."}</p>
      ) : null}
      {park === "spieler" ? (
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={busy} className="h-11 flex-1 rounded-card bg-line font-medium text-bg disabled:opacity-40" onClick={() => setSolo("home")}>Homeplay</button>
        <button type="button" disabled={busy} className="h-11 flex-1 rounded-card bg-surface disabled:opacity-40" onClick={() => setSolo("pc")}>PC-Spiel</button>
      </div>
      ) : null}
      {venue && park === "teams" ? (
        <TeamPark boot={boot} venueId={venue.id} busy={busy} onInvite={(n) => invite(n, true)} />
      ) : venue ? (
      <>
      <p className="mt-5 text-sm text-muted">
        {ratingOpen ? "Erst bewerten, dann spielen." : busy ? "Ein Spiel läuft schon." : "Wimpel sortiert nur. Der Spielmodus kommt im Warteraum."}
      </p>
      <ul className="mt-3 space-y-2">
        {sorted.map((n) => (
          <li key={n.id} className="flex items-center gap-2">
            <button type="button" onClick={() => setBio(n)} className="flex min-w-0 flex-1 items-center gap-3 rounded-card bg-surface p-3 text-left">
              <img src={FIGURES.find((f) => f.id === n.figureId)?.src} alt="" className="h-14 w-12 rounded-card object-cover" />
              <span className="flex-1">
                <span className="block font-medium">{n.name}</span>
                <span className="text-xs text-muted">
                  {picked ? `${Math.round(ratingOf(n))}` : `Skill ${n.skill}`}
                  {n.live ? " · Live" : ""}
                </span>
              </span>
            </button>
            <button
              type="button"
              disabled={busy}
              className="h-14 rounded-card bg-line px-3 text-sm font-medium text-bg disabled:bg-surface disabled:text-muted"
              onClick={() => invite(n)}
            >
              Einladen
            </button>
          </li>
        ))}
      </ul>
      {bio ? <Bio npc={bio} sport={picked} onClose={() => setBio(null)} onProfile={onProfile} /> : null}
      </>
      ) : null}
      {solo === "pc" ? (
        <PcWait
          filming={boot.filming}
          onLive={onLive}
          onClose={() => setSolo(null)}
          onSaved={(input) => {
            onSaved(input);
            setSolo(null);
          }}
        />
      ) : null}
      {solo === "home" ? (
        <HomeWait
          people={people}
          following={boot.following}
          filming={boot.filming}
          onLive={onLive}
          onClose={() => setSolo(null)}
          onInvite={(person) => {
            setSolo(null);
            onScan({ id: person.id, name: person.name }, "schnick");
          }}
          onSaved={(input) => {
            onSaved(input);
            setSolo(null);
          }}
        />
      ) : null}
      {qr ? (
        <QrSheet
          person={qr}
          selfId={me.id}
          canChallenge={ready}
          onClose={() => setQr(null)}
          onFollow={async (person) => {
            await onFollow(person);
            setQr(null);
          }}
          onChallenge={(person) => {
            setQr(null);
            if (picked) onScan(person, picked);
          }}
        />
      ) : null}
    </section>
  );
}

function TeamPark({
  boot,
  venueId,
  busy,
  onInvite,
}: {
  boot: Bootstrap;
  venueId: string;
  busy: boolean;
  onInvite: (npc: Npc) => void;
}) {
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [sent, setSent] = useState("");
  const rows = boot.teams
    .map((team) => ({ team, count: team.plays.find((play) => play.place === venueId)?.count ?? 0 }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count);
  const me = `user:${boot.profile.userId}`;

  async function writeTeam(team: Team) {
    const text = draft.trim();
    if (!text) return;
    const recipients = new Map<string, string>();
    const ownerKey = team.ownerId.startsWith("user:") ? team.ownerId : "";
    if (ownerKey && ownerKey !== me) recipients.set(ownerKey, team.mine ? boot.profile.displayName : "Creator");
    for (const captain of team.members.filter((member) => member.role === "captain")) {
      if (!captain.personKey || captain.personKey === me) continue;
      recipients.set(captain.personKey, captain.name);
    }
    if (!recipients.size) {
      setSent("Kein Empfänger.");
      return;
    }
    for (const [id, name] of recipients) {
      await sendMessage({ data: { toId: id, toName: name, body: text } });
    }
    setDraft("");
    setOpen(null);
    setSent(`${team.name}: ${recipients.size} Nachricht${recipients.size === 1 ? "" : "en"} an Creator und Kapitäne`);
  }

  return (
    <div className="mt-4 space-y-3">
      <p className="text-sm text-muted">Teams, die oft auf diesem Platz spielen. Anschreiben geht an Creator und Kapitäne.</p>
      {sent ? <p className="text-xs text-line">{sent}</p> : null}
      {rows.length ? rows.map(({ team, count }) => {
        const captains = team.members.filter((member) => member.role === "captain");
        const present = team.members
          .map((member) => boot.npcs.find((npc) => `npc:${npc.id}` === member.personKey || npc.name === member.name))
          .filter((npc): npc is Npc => Boolean(npc && npc.venueId === venueId));
        return (
          <div key={team.id} className="rounded-card bg-surface p-3">
            <p className="flex justify-between font-medium"><span>{team.name}</span><span className="text-sm text-muted">{count} Spiele</span></p>
            <p className="mt-1 text-xs text-muted">Creator {team.mine ? "du" : "einer"} · Kapitäne {captains.map((member) => member.name).join(", ") || "keine"}</p>
            <p className="text-xs text-muted">{team.members.map((member) => member.role === "captain" ? `${member.name} · Kapitän` : member.name).join(", ")}</p>
            {present[0] ? (
              <button type="button" disabled={busy} className="tab tab-on mt-3 disabled:opacity-40" onClick={() => onInvite(present[0])}>
                {present[0].name.split(" ")[0]} einladen
              </button>
            ) : (
              <p className="mt-2 text-xs text-muted">Niemand vom Team ist eingecheckt.</p>
            )}
            {open === team.id ? (
              <div className="mt-3 space-y-2">
                <input className="field" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Nachricht an Creator und Kapitäne" aria-label="Nachricht" />
                <div className="flex gap-2">
                  <button type="button" className="h-11 flex-1 rounded-card bg-line font-medium text-bg" onClick={() => void writeTeam(team)}>Senden</button>
                  <button type="button" className="h-11 rounded-card bg-bg px-3 text-sm" onClick={() => setOpen(null)}>Zurück</button>
                </div>
              </div>
            ) : (
              <button type="button" className="tab mt-2" onClick={() => { setOpen(team.id); setDraft(""); setSent(""); }}>Team anschreiben</button>
            )}
          </div>
        );
      }) : <p className="text-sm text-muted">Hier spielt noch kein Team regelmäßig.</p>}
    </div>
  );
}

function rate(skill: number, salt: number) {
  return Math.min(82, Math.max(28, Math.round(skill * 0.55 + salt)));
}

function Bio({ npc, sport, onClose, onProfile }: { npc: Npc; sport: string | null; onClose: () => void; onProfile: (name: string) => void }) {
  const spec = SPORTS.find((s) => s.id === sport);
  const general = rate(npc.skill, 12);
  return (
    <Sheet title="" onClose={onClose}>
      <button type="button" className="font-display text-2xl" onClick={() => onProfile(npc.name)}>{npc.name}</button>
      <div className="flex items-center gap-3">
        <img src={FIGURES.find((f) => f.id === npc.figureId)?.src} alt="" className="h-20 w-16 rounded-card object-cover" />
        <div>
          <p className="text-sm text-muted">Fairplay {npc.fairplay} · Skill {npc.skill}</p>
          {npc.live ? <p className="text-xs text-line">Live</p> : null}
        </div>
      </div>
      {spec ? (
        <div className="space-y-2">
          <p className="text-xs tracking-wide text-muted">Winrate · {spec.label}</p>
          {spec.formats.map((f, i) => (
            <div key={f} className="flex items-center justify-between rounded-card bg-bg px-3 py-2">
              <span className="text-sm">{f}</span>
              <span className="text-sm text-line">{rate(npc.skill, i * 7 + f.length)}%</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-card bg-bg px-3 py-3">
          <p className="text-xs text-muted">Allgemeine Winrate</p>
          <p className="font-display text-3xl">{general}%</p>
          <p className="mt-1 text-xs text-muted">Sportart wählen zeigt die Modi.</p>
        </div>
      )}
    </Sheet>
  );
}

function GameRoom({ title, label, onGiveUp, onAbort, children }: { title: string; label: string; onGiveUp: () => void; onAbort: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 mx-auto flex w-full max-w-md flex-col bg-bg text-fg">
      <div className="flex items-center justify-between px-5 pt-5">
        <p className="text-[11px] font-medium tracking-[0.22em] text-line">SPIELRAUM</p>
        <div className="flex gap-3">
          <button type="button" className="text-sm text-muted" onClick={onAbort}>Abbrechen</button>
          <button type="button" className="text-sm text-muted" onClick={onGiveUp}>Aufgeben</button>
        </div>
      </div>
      <div className="px-5 pt-3">
        <h1 className="font-display text-4xl leading-none">{title}</h1>
        <p className="mt-2 text-sm text-muted">{label}</p>
      </div>
      <div className="mt-4 flex-1 overflow-y-auto px-5 pb-8">{children}</div>
    </div>
  );
}

function PcWait({
  filming,
  onLive,
  onClose,
  onSaved,
}: {
  filming: boolean;
  onLive: (on: boolean) => void;
  onClose: () => void;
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
}) {
  const [play, setPlay] = useState(false);
  const [sport, setSport] = useState<"schnick" | "schach" | "darts" | "">("");
  const [format, setFormat] = useState("");
  const formats = SPORTS.find((s) => s.id === sport)?.formats ?? [];
  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-md flex-col bg-bg text-fg">
      <div className="flex items-center justify-between px-5 pt-5">
        <p className="text-[11px] font-medium tracking-[0.22em] text-line">WARTERAUM</p>
        <div className="flex items-center gap-2">
          <button type="button" className={`text-sm ${filming ? "text-line" : "text-muted"}`} onClick={() => onLive(!filming)}>{filming ? "Live" : "Live gehen"}</button>
          <button type="button" className="text-sm text-muted" onClick={onClose}>Schließen</button>
        </div>
      </div>
      <div className="px-5 pt-3">
        <h1 className="font-display text-4xl leading-none">PC-Spiel</h1>
        <p className="mt-2 text-sm text-muted">Modus hier wählen. Unabhängig vom Raum.</p>
      </div>
      {play && sport ? (
        <GameRoom
          title="PC-Spiel"
          label={sportLabel(sport)}
          onGiveUp={() => onSaved({ sport, format, mode: "casual", opponentLabel: "Computer", opponentKey: null, score: "Aufgabe", winner: "opponent", aborted: true, vsComputer: true, confirmed: true })}
          onAbort={() => onSaved({ sport, format, mode: "casual", opponentLabel: "Computer", opponentKey: null, score: "Abbruch", winner: "", aborted: true, vsComputer: true, confirmed: true })}
        >
          <Games only={sport} forceVersus="computer" lockRanked opponentName="Computer" startFormat={format} onSaved={onSaved} />
        </GameRoom>
      ) : (
        <div className="mt-6 flex flex-1 flex-col px-5 pb-8">
          <div className="grid place-items-center">
            <div className="radar grid h-36 w-36 place-items-center rounded-full">
              <div className="text-center">
                <p className="font-display text-2xl">PC</p>
                <p className="text-xs text-muted">bereit</p>
              </div>
            </div>
          </div>
          <div className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-2">
            {(["schnick", "schach", "darts"] as const).map((id) => {
              const spec = SPORTS.find((s) => s.id === id);
              const active = sport === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setSport(id); setFormat(spec?.formats[0] ?? ""); }}
                  className="flex h-16 w-20 shrink-0 items-center justify-center text-2xl"
                  style={{
                    clipPath: "polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)",
                    background: active ? "#e7ff6a" : "#1c2418",
                  }}
                  aria-label={spec?.label}
                >
                  {spec?.emoji}
                </button>
              );
            })}
          </div>
          {formats.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {formats.map((f) => (
                <button key={f} type="button" className={format === f ? "tab tab-on" : "tab"} onClick={() => setFormat(f)}>{f}</button>
              ))}
            </div>
          ) : null}
          <div className="mt-3 rounded-card border border-line/40 bg-surface px-4 py-4">
            <p className="font-medium">Computer</p>
            <p className="text-xs text-line">Casual. Wird nicht getrackt.</p>
          </div>
          <button type="button" disabled={!sport || !format} className="mt-auto h-14 w-full rounded-card bg-line font-medium text-bg disabled:opacity-40" onClick={() => setPlay(true)}>
            Gegen Computer starten
          </button>
        </div>
      )}
    </div>
  );
}

function HomeWait({
  people,
  following,
  filming,
  onLive,
  onClose,
  onInvite,
  onSaved,
}: {
  people: Npc[];
  following: { id: string; name: string }[];
  filming: boolean;
  onLive: (on: boolean) => void;
  onClose: () => void;
  onInvite: (person: { id: string; name: string }) => void;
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
}) {
  const [queue, setQueue] = useState<"casual" | "ranked" | null>(null);
  const [lane, setLane] = useState<"casual" | "ranked">("casual");
  const [found, setFound] = useState<string | null>(null);
  const [play, setPlay] = useState<"casual" | "ranked" | null>(null);
  const [sport, setSport] = useState<"schnick" | "schach" | "darts" | "">("");
  const [format, setFormat] = useState("");
  const formats = SPORTS.find((s) => s.id === sport)?.formats ?? [];
  const friends = [
    ...people.map((n) => ({ id: `npc:${n.id}`, name: n.name })),
    ...following.filter((f) => !people.some((n) => `npc:${n.id}` === f.id)),
  ];
  const locked = Boolean(queue);
  const sportName = sport === "schnick" ? "Schnick" : sport ? sportLabel(sport) : "";
  useEffect(() => {
    if (!queue || found) return;
    const pool = friends.length ? friends.map((f) => f.name) : ["Mix", "Nova", "Kian"];
    const timer = setTimeout(() => {
      const name = pool[Math.floor(Math.random() * pool.length)];
      setFound(name);
      setPlay(queue);
    }, 1200);
    return () => clearTimeout(timer);
  }, [queue, found]);
  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-md flex-col bg-bg text-fg">
      <div className="flex items-end justify-between px-5 pt-5">
        <div>
          <p className="text-xs tracking-[0.18em] text-muted">WARTERAUM</p>
          <h1 className="font-display text-4xl leading-none">Homeplay</h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={`h-11 rounded-full px-4 text-sm ${filming ? "bg-line text-bg" : "bg-surface"}`} onClick={() => onLive(!filming)}>{filming ? "Live" : "Live gehen"}</button>
          <button type="button" className="h-11 rounded-full bg-surface px-4 text-sm" onClick={onClose}>Schließen</button>
        </div>
      </div>
      <div className="mx-5 mt-4 grid grid-cols-2 gap-2 rounded-card bg-surface p-1">
        <button type="button" disabled={locked} className={`h-12 rounded-card text-sm font-medium disabled:opacity-60 ${lane === "casual" ? "bg-line text-bg" : "text-muted"}`} onClick={() => setLane("casual")}>Casual</button>
        <button type="button" disabled={locked || format === "Unbegrenzt"} className={`h-12 rounded-card text-sm font-medium disabled:opacity-60 ${lane === "ranked" ? "bg-line text-bg" : "text-muted"}`} onClick={() => setLane("ranked")}>Rangliste</button>
      </div>
      {play && found && sport ? (
        <GameRoom
          title={found}
          label={`${sportLabel(sport)} · ${format}`}
          onGiveUp={() => onSaved({ sport, format, mode: play, opponentLabel: found, opponentKey: null, score: "Aufgabe", winner: "opponent", aborted: true, vsComputer: false, confirmed: true })}
          onAbort={() => onSaved({ sport, format, mode: play, opponentLabel: found, opponentKey: null, score: "Abbruch", winner: "", aborted: true, vsComputer: false, confirmed: true })}
        >
          <Games
            only={sport}
            forceVersus="person"
            lockRanked={play === "casual"}
            rankedStart={play === "ranked"}
            opponentName={found}
            startFormat={format}
            onSaved={onSaved}
          />
        </GameRoom>
      ) : locked ? (
        <div className="flex flex-1 flex-col px-5 pb-8">
          <div className="grid flex-1 place-items-center">
            <div className="radar grid h-44 w-44 animate-pulse place-items-center rounded-full text-center">
              <p className="font-display text-3xl">Suche</p>
              <p className="text-xs text-muted">{lane === "ranked" ? "Rangliste" : "Casual"}</p>
            </div>
          </div>
          <div className="rounded-card bg-surface px-4 py-4">
            <p className="font-medium">{sportName} · {format}</p>
            <p className="mt-1 text-sm text-muted">Modus ist fest. Der Gegner startet das Spiel.</p>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col px-5 pt-6 pb-6">
          <p className="text-xs tracking-[0.18em] text-muted">SPORT</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["schnick", "schach", "darts"] as const).map((id) => {
              const spec = SPORTS.find((s) => s.id === id);
              const active = sport === id;
              const name = id === "schnick" ? "Schnick" : spec?.label ?? id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setSport(id); setFormat(spec?.formats[0] ?? ""); }}
                  className={`flex h-28 flex-col items-center justify-center gap-2 rounded-card ${active ? "bg-line text-bg" : "bg-surface text-fg"}`}
                  aria-label={spec?.label}
                >
                  <span className="text-3xl">{spec?.emoji}</span>
                  <span className="text-sm font-medium">{name}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-6 text-xs tracking-[0.18em] text-muted">FORMAT</p>
          {sport ? (
            <div className="mt-2 space-y-2">
              {formats.map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`flex h-14 w-full items-center rounded-card px-4 text-left font-medium ${format === f ? "bg-line text-bg" : "bg-surface"}`}
                  onClick={() => { setFormat(f); if (f === "Unbegrenzt") setLane("casual"); }}
                >
                  {f}
                </button>
              ))}
            </div>
          ) : <p className="mt-2 text-sm text-muted">Erst eine Sportart.</p>}
          <div className="mt-auto pt-6">
            <button
              type="button"
              disabled={!sport || !format}
              className="mt-3 h-14 w-full rounded-card bg-line font-medium text-bg disabled:opacity-40"
              onClick={() => { setQueue(lane); setFound(null); setPlay(null); }}
            >
              Gegner suchen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Challenge({
  npc,
  opponentKey,
  preferred,
  sports,
  people,
  onClose,
  onSubmit,
}: {
  npc: Npc;
  opponentKey: string;
  preferred: string | null;
  sports: string[];
  people: string[];
  onClose: () => void;
  onSubmit: (input: { sport: string; format: string; mode: "ranked" | "casual"; opponentLabel: string; opponentKey: string; partnerLabel: string | null }) => void;
}) {
  const options = SPORTS.filter((s) => sports.includes(s.id) || s.id === preferred);
  const [sport, setSport] = useState(options.find((s) => s.id === preferred)?.id ?? options[0]?.id ?? "fussball");
  const formats = SPORTS.find((s) => s.id === sport)?.formats ?? ["1 gegen 1"];
  const [format, setFormat] = useState<string>(formats[0]);
  const [mode, setMode] = useState<"ranked" | "casual">("ranked");
  const [partner, setPartner] = useState(people.find((p) => p !== npc.name) ?? "");
  const teamFormat = format.includes("2");
  return (
    <Sheet title={npc.name} onClose={onClose}>
      <p className="text-sm text-muted">Du bist Gastgeber. Nur Rangliste wird getrackt. Casual zählt nicht.</p>
      <div className="flex flex-wrap gap-2">
        {options.map((s) => (
          <button key={s.id} type="button" className={sport === s.id ? "tab tab-on" : "tab"} onClick={() => { setSport(s.id); setFormat(s.formats[0]); }}>
            {s.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {formats.map((f) => (
          <button key={f} type="button" className={format === f ? "tab tab-on" : "tab"} onClick={() => setFormat(f)}>
            {f}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button type="button" className={mode === "casual" ? "tab tab-on" : "tab"} onClick={() => setMode("casual")}>Casual</button>
        <button type="button" className={mode === "ranked" ? "tab tab-on" : "tab"} onClick={() => setMode("ranked")}>Rangliste</button>
      </div>
      {teamFormat ? (
        <label className="block text-sm">
          Partner
          <select className="field mt-1" value={partner} onChange={(e) => setPartner(e.target.value)}>
            {people.filter((p) => p !== npc.name).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      ) : null}
      <button
        type="button"
        className="h-12 w-full rounded-card bg-line font-medium text-bg"
        onClick={() =>
          onSubmit({
            sport,
            format,
            mode,
            opponentLabel: npc.name,
            opponentKey,
            partnerLabel: teamFormat ? partner : null,
          })
        }
      >
        Einladen
      </button>
    </Sheet>
  );
}

type SidePerson = { key: string; name: string; src: string };

function SideBoard({
  teamMode,
  leftName,
  rightName,
  people,
  sides,
  meKey,
  onMove,
}: {
  teamMode: boolean;
  leftName: string;
  rightName: string;
  people: SidePerson[];
  sides: Record<string, "left" | "right">;
  meKey: string;
  onMove: (key: string, side: "left" | "right") => void;
}) {
  const [drag, setDrag] = useState<{ key: string; x: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  function drop(key: string, clientX: number) {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    onMove(key, clientX < box.left + box.width / 2 ? "left" : "right");
  }

  function side(key: string) {
    return sides[key] ?? (key === meKey ? "left" : "right");
  }

  return (
    <div ref={frame} className="grid h-72 grid-cols-2 gap-2">
      {(["left", "right"] as const).map((lane) => (
        <div key={lane} className={`relative flex flex-col rounded-card px-2 pt-3 ${lane === "left" ? "bg-line/10" : "bg-surface"}`}>
          <p className="text-center text-xs font-medium">{lane === "left" ? leftName : rightName}</p>
          <div className="mt-2 flex flex-1 items-end justify-center gap-1 overflow-hidden">
            {people.filter((p) => side(p.key) === lane).map((p) => (
              <button
                key={p.key}
                type="button"
                className="flex flex-col items-center"
                style={{ transform: drag?.key === p.key ? `translateX(${drag.x}px)` : undefined }}
                onPointerDown={(e) => {
                  if (teamMode) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ key: p.key, x: 0 });
                }}
                onPointerMove={(e) => {
                  if (teamMode || drag?.key !== p.key) return;
                  setDrag({ key: p.key, x: e.movementX + (drag?.x ?? 0) });
                }}
                onPointerUp={(e) => {
                  if (teamMode) return;
                  drop(p.key, e.clientX);
                  setDrag(null);
                }}
              >
                <img src={p.src} alt="" className="figure-shot h-36 w-16 object-contain object-bottom" />
                <span className="text-[11px]">{p.name}</span>
              </button>
            ))}
          </div>
          {!teamMode ? <p className="pb-2 text-center text-[10px] text-muted">Ziehen</p> : null}
        </div>
      ))}
    </div>
  );
}

function refPlayersOk(match: Bootstrap["matches"][number], me: string) {
  if (!match.refereeKey) return true;
  const needed = match.host ? [me] : [];
  if (match.opponentKey?.startsWith("user:")) needed.push(match.opponentKey);
  if (!match.host) needed.push(me);
  const accepted = new Set((match.refOk ?? "").split(",").filter(Boolean));
  return needed.every((key) => accepted.has(key));
}

function LivePoll({ matchId }: { matchId: number }) {
  const [polls, setPolls] = useState<{ id: number; question: string; author: string; votes: { choice: string; n: number }[] }[]>([]);
  const choices = ["Punkt gilt", "Punkt gilt nicht", "Foul", "Wiederholung"];
  async function load() {
    setPolls(await listPolls({ data: matchId }));
  }
  useEffect(() => {
    void load();
  }, [matchId]);
  return (
    <div className="space-y-2 rounded-card bg-surface p-3">
      <p className="text-xs text-muted">Live-Chat · Situation</p>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <button key={choice} type="button" className="h-9 rounded-card bg-bg px-3 text-xs" onClick={async () => { await createPoll({ data: { matchId, question: choice } }); await load(); }}>
            {choice}
          </button>
        ))}
      </div>
      {polls.map((poll) => (
        <div key={poll.id} className="rounded-card bg-bg px-3 py-2">
          <p className="text-sm">{poll.author}: {poll.question}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {choices.map((choice) => {
              const count = poll.votes.find((v) => v.choice === choice)?.n ?? 0;
              return (
                <button key={choice} type="button" className="h-8 rounded-card bg-surface px-2 text-xs" onClick={async () => { await votePoll({ data: { pollId: poll.id, choice } }); await load(); }}>
                  {choice} {count}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Room({
  boot,
  match,
  teamMode,
  filming,
  onLive,
  onClose,
  onSetup,
  onInviteMore,
  onAccept,
  onReady,
  onReferee,
  onAcceptRef,
  onStart,
  onSend,
  onAbort,
  onOpenLobby,
}: {
  boot: Bootstrap;
  match: Bootstrap["matches"][number];
  teamMode: boolean;
  filming: boolean;
  onLive: (on: boolean) => void;
  onClose: () => void;
  onSetup: (sport: string, format: string, mode: "ranked" | "casual") => void;
  onInviteMore: (npc: Npc) => void;
  onAccept: () => void;
  onReady: (who: "host" | "guest" | "ref") => void;
  onReferee: (key: string, name: string) => void;
  onAcceptRef: () => void;
  onStart: () => void;
  onSend: (score: string, winner: "me" | "opponent") => void;
  onAbort: () => void;
  onOpenLobby: (id: number) => void;
}) {
  const [score, setScore] = useState("");
  const [winner, setWinner] = useState<"me" | "opponent">("me");
  const [rules, setRules] = useState(false);
  const [pickRef, setPickRef] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [agreed, setAgreed] = useState<Record<string, string>>({});
  const checked = boot.npcs.filter((n) => (!boot.checkinVenueId || n.venueId === boot.checkinVenueId) && `npc:${n.id}` !== match.opponentKey);
  const videoRef = useRef<HTMLVideoElement>(null);
  const sportRow = useRef<HTMLDivElement>(null);
  const waiting = match.status === "lobby" || match.status === "invited";
  const joined = match.status !== "invited";
  const playing = match.status === "live";
  const home = match.sport === "schnick" || match.sport === "schach" || match.sport === "darts" ? match.sport : null;
  const allReady = match.hostReady && match.guestReady && (!match.refereeKey || match.refReady);
  const me = `user:${boot.profile.userId}`;
  const meFigure = FIGURES.find((f) => f.id === boot.profile.figureId);
  const guestNpc = Boolean(match.opponentKey?.startsWith("npc:"));
  const refNpc = Boolean(match.refereeKey?.startsWith("npc:"));
  const guest = boot.npcs.find((n) => `npc:${n.id}` === match.opponentKey);
  const guestFigure = FIGURES.find((f) => f.id === guest?.figureId);
  const others = boot.npcs.filter((n) => `npc:${n.id}` !== match.opponentKey && `npc:${n.id}` !== match.refereeKey);
  const extra = boot.matches.filter((m) => m.host && m.id !== match.id && (m.status === "invited" || m.status === "lobby"));
  const clockMode = (format || match.format) === "Around the Clock";
  const clockRanked = clockMode && (mode === "ranked" || match.mode === "ranked");
  const clockOpen = clockMode && !clockRanked;
  const players = 2 + extra.length;
  const sideFormat = /2 gegen 2|Duo|Lattenschießen|Horse/.test(format || match.format);
  const sideMatch = teamMode || sideFormat;
  const myTeam = boot.teams.find((t) => t.mine) ?? boot.teams.find((t) => t.members.some((m) => m.personKey === me)) ?? null;
  const oppTeam = boot.teams.find((t) => t.id !== myTeam?.id && t.members.some((m) => m.personKey === match.opponentKey || m.name === match.opponentLabel)) ?? null;
  const sidePeople: SidePerson[] = teamMode
    ? [
        ...(myTeam?.members ?? [{ personKey: me, name: "Du", role: "captain" as const }]).map((m, i) => ({
          key: m.personKey || m.name,
          name: m.personKey === me ? "Du" : m.name.split(" ")[0],
          src: FIGURES[i % Math.max(FIGURES.length, 1)]?.src,
        })),
        ...(oppTeam?.members ?? [{ personKey: match.opponentKey || match.opponentLabel, name: match.opponentLabel, role: "captain" as const }]).map((m, i) => ({
          key: m.personKey || m.name,
          name: m.name.split(" ")[0],
          src: FIGURES[(i + 1) % Math.max(FIGURES.length, 1)]?.src,
        })),
      ]
    : [
        { key: me, name: "Du", src: meFigure?.src },
        { key: match.opponentKey || match.opponentLabel, name: match.opponentLabel.split(" ")[0], src: guestFigure?.src },
        ...extra.map((m, i) => {
          const npc = boot.npcs.find((n) => `npc:${n.id}` === m.opponentKey);
          return { key: m.opponentKey || m.opponentLabel, name: m.opponentLabel.split(" ")[0], src: FIGURES.find((f) => f.id === npc?.figureId)?.src };
        }),
      ];
  const [sides, setSides] = useState<Record<string, "left" | "right">>({});
  function sideOf(key: string) {
    if (teamMode) {
      if (myTeam?.members.some((m) => m.personKey === key || m.name === key)) return "left";
      return "right";
    }
    if (sides[key]) return sides[key];
    return key === me ? "left" : "right";
  }
  function moveSide(key: string, side: "left" | "right") {
    if (teamMode) return;
    setSides((prev) => ({ ...prev, [key]: side }));
  }
  const leftName = teamMode ? myTeam?.name ?? "Dein Team" : "Links";
  const rightName = teamMode ? oppTeam?.name ?? match.opponentLabel : "Rechts";
  const [sport, setSport] = useState("");
  const [format, setFormat] = useState("");
  const [mode, setMode] = useState<"ranked" | "casual">("casual");
  const venueSports = new Set(boot.venues.find((v) => v.id === boot.checkinVenueId)?.sports.split(",") ?? []);
  const offeredSports = teamMode
    ? teamSports().filter((s) => venueSports.has(s.id) || s.home)
    : SPORTS.filter((s) => !s.home && venueSports.has(s.id));
  const formats = teamMode ? TEAM_FORMATS[sport] ?? [] : SPORTS.find((s) => s.id === sport)?.formats ?? ["1 gegen 1"];
  const setupKey = `${sport}|${format}|${mode}`;
  function agree(who: string) {
    setAgreed((prev) => ({ ...prev, [who]: setupKey }));
    if (who === "host" || who === "guest" || who === "ref") onReady(who);
  }
  const hostOk = agreed.host === setupKey;
  const guestOk = agreed.guest === setupKey;
  useEffect(() => {
    if (!waiting || !match.streaming) return;
    let stream: MediaStream | null = null;
    navigator.mediaDevices?.getUserMedia({ video: true, audio: false }).then((next) => {
      stream = next;
      if (videoRef.current) videoRef.current.srcObject = next;
    }).catch(() => undefined);
    return () => stream?.getTracks().forEach((track) => track.stop());
  }, [waiting, match.streaming]);
  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-md flex-col bg-bg text-fg">
      <div className="flex items-center justify-between px-5 pt-5">
        <p className="text-[11px] font-medium tracking-[0.22em] text-line">{playing ? "SPIELRAUM" : "WARTERAUM"}</p>
        <div className="flex items-center gap-3">
          <button type="button" className={`text-sm ${filming ? "text-line" : "text-muted"}`} onClick={() => onLive(!filming)}>{filming ? "Live" : "Live gehen"}</button>
          <button type="button" className="text-sm text-line" onClick={() => setJoinOpen(true)}>QR</button>
          <button type="button" className="text-sm text-muted" onClick={onClose}>Schließen</button>
        </div>
      </div>
      <div className="px-5 pt-3">
        <h1 className="font-display text-4xl leading-none">{match.opponentLabel}</h1>
        <p className="mt-2 text-sm text-muted">
          {sport ? `${sportLabel(sport)} · ${format || "Format"} · ${mode === "ranked" ? "Rangliste" : "Casual"}` : "Spielmodus hier wählen"}
          {match.refereeName ? ` · Schiri ${match.refereeName}` : ""}
        </p>
      </div>
      <div className="mt-5 flex-1 space-y-3 overflow-y-auto px-5 pb-8">
      {waiting ? (
        <>
          {sideMatch ? (
            <SideBoard
              teamMode={teamMode}
              leftName={leftName}
              rightName={rightName}
              people={sidePeople}
              sides={Object.fromEntries(sidePeople.map((p) => [p.key, sideOf(p.key)]))}
              meKey={me}
              onMove={moveSide}
            />
          ) : (
          <div className="relative flex h-64 items-end justify-center gap-8">
            <button type="button" onClick={() => agree("host")} className="relative flex flex-col items-center">
              <span className={`absolute -top-3 h-4 w-4 rounded-full ${hostOk ? "bg-line shadow-[0_0_16px_4px] shadow-line" : "bg-border"}`} />
              {meFigure?.src ? <img src={meFigure.src} alt="" className="figure-shot h-48 w-32 object-contain object-bottom" /> : null}
              <span className="text-xs">Du</span>
            </button>
            <button type="button" onClick={() => { if (!joined && guestNpc) onAccept(); agree("guest"); }} className="relative flex flex-col items-center">
              <span className={`absolute -top-3 h-4 w-4 rounded-full ${guestOk ? "bg-line shadow-[0_0_16px_4px] shadow-line" : "bg-border"}`} />
              {guestFigure?.src ? <img src={guestFigure.src} alt="" className="figure-shot h-44 w-28 object-contain object-bottom" /> : null}
              <span className="text-xs">{match.opponentLabel.split(" ")[0]}</span>
            </button>
          </div>
          )}
          <button type="button" onClick={() => setSetupOpen(true)} className="flex w-full items-center justify-between rounded-card bg-surface px-4 py-4 text-left">
            <span>
              <span className="block text-xs text-muted">Spielmodus</span>
              <span className="font-medium">{sport ? `${sportLabel(sport)} · ${format}` : "Noch nicht gewählt"}</span>
            </span>
            <span className={`rounded-full px-3 py-1 text-xs ${mode === "ranked" ? "bg-line text-bg" : "bg-bg text-muted"}`}>
              {mode === "ranked" ? "Rangliste" : "Casual"}
            </span>
          </button>
          {sideMatch ? <p className="text-xs text-muted">{teamMode ? "Teams stehen fest." : "Zieh dich auf eine Seite. Wie bei FIFA."}</p> : <p className="text-xs text-muted">Tipp den Avatar für Ready. Der Kreis leuchtet.</p>}
          {match.host && clockOpen ? (
            <button type="button" className="flex w-full items-center justify-between rounded-card bg-surface px-4 py-3 text-left" onClick={() => setPickMore((v) => !v)}>
              <span className="font-medium">Beitreten, bis 6</span>
              <span className="text-line">{pickMore ? "–" : "+"}</span>
            </button>
          ) : match.host && !clockRanked ? (
            <button type="button" className="flex w-full items-center justify-between rounded-card bg-surface px-4 py-3 text-left" onClick={() => setPickMore((v) => !v)}>
              <span className="font-medium">Weitere einladen</span>
              <span className="text-line">{pickMore ? "–" : "+"}</span>
            </button>
          ) : null}
          {clockRanked ? <p className="text-xs text-muted">Around the Clock Rangliste ist 1 gegen 1.</p> : null}
          {clockOpen ? <p className="text-xs text-muted">Casual vor Ort: QR oder engere Freunde, höchstens 6. Casual online bleibt 1 gegen 1.</p> : null}
          {pickMore && clockOpen ? (
            <ul className="space-y-2">
              {boot.closeFriends.filter((p) => p.id !== me && !extra.some((m) => m.opponentKey === p.id)).map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-card bg-surface p-2">
                  <span className="flex-1 text-sm">{p.name}</span>
                  <button type="button" disabled={players >= 6} className="h-10 rounded-card bg-line px-3 text-sm font-medium text-bg disabled:opacity-40" onClick={() => onInviteMore({ id: p.id.replace(/^npc:/, ""), name: p.name, figureId: "nova", venueId: "", fairplay: 0, skill: 0, votes: 0, live: false, sport: "" })}>Einladen</button>
                </li>
              ))}
              {checked.map((n) => (
                <li key={n.id} className="flex items-center gap-3 rounded-card bg-surface p-2">
                  <img src={FIGURES.find((f) => f.id === n.figureId)?.src} alt="" className="h-12 w-10 rounded-card object-cover" />
                  <span className="flex-1 text-sm">{n.name}</span>
                  <button type="button" disabled={players >= 6} className="h-10 rounded-card bg-line px-3 text-sm font-medium text-bg disabled:opacity-40" onClick={() => onInviteMore(n)}>Einladen</button>
                </li>
              ))}
            </ul>
          ) : pickMore ? (
            <ul className="space-y-2">
              {checked.map((n) => (
                <li key={n.id} className="flex items-center gap-3 rounded-card bg-surface p-2">
                  <img src={FIGURES.find((f) => f.id === n.figureId)?.src} alt="" className="h-12 w-10 rounded-card object-cover" />
                  <span className="flex-1 text-sm">{n.name}</span>
                  <button type="button" className="h-10 rounded-card bg-line px-3 text-sm font-medium text-bg" onClick={() => onInviteMore(n)}>Einladen</button>
                </li>
              ))}
            </ul>
          ) : null}
          <button type="button" className="flex w-full items-center justify-between rounded-card bg-surface px-4 py-4 text-left" onClick={() => setRules((v) => !v)}>
            <span className="font-medium">Regeln</span>
            <span className="text-muted">{rules ? "–" : "+"}</span>
          </button>
          {rules ? <p className="rounded-card bg-surface px-4 py-3 text-sm">{scoreRule(sport || match.sport, format || match.format).text}</p> : null}
          {match.host ? (
            <button type="button" className="flex w-full items-center justify-between rounded-card bg-surface px-4 py-3 text-left" onClick={() => setPickRef((v) => !v)}>
              <span className="font-medium">{match.refereeName ? `Schiri ${match.refereeName}` : "Schiedsrichter einladen"}</span>
              <span className="text-line">{pickRef ? "–" : "+"}</span>
            </button>
          ) : null}
          {pickRef && !match.refereeKey ? (
            <ul className="space-y-2">
              {checked.map((n) => (
                <li key={n.id} className="flex items-center gap-3 rounded-card bg-surface p-2">
                  <img src={FIGURES.find((f) => f.id === n.figureId)?.src} alt="" className="h-12 w-10 rounded-card object-cover" />
                  <span className="flex-1 text-sm">{n.name}</span>
                  <button type="button" className="h-10 rounded-card bg-line px-3 text-sm font-medium text-bg" onClick={() => onReferee(`npc:${n.id}`, n.name)}>Als Schiri</button>
                </li>
              ))}
            </ul>
          ) : null}
          {match.refereeKey ? (
            <div className="rounded-card bg-surface px-4 py-3">
              <p className="text-sm">Schiri {match.refereeName}. Alle Spieler müssen zustimmen.</p>
              {(() => {
                const needed = match.host ? [me] : [];
                if (match.opponentKey?.startsWith("user:")) needed.push(match.opponentKey);
                if (!match.host) needed.push(me);
                const accepted = new Set((match.refOk ?? "").split(",").filter(Boolean));
                const mine = accepted.has(me);
                return mine ? <p className="mt-2 text-xs text-line">Du hast den Schiri akzeptiert.</p> : (
                  <button type="button" className="mt-2 h-10 rounded-card bg-line px-3 text-sm font-medium text-bg" onClick={onAcceptRef}>Schiri akzeptieren</button>
                );
              })()}
            </div>
          ) : null}
          {match.host ? (
            <button type="button" disabled={!hostOk || !guestOk || !refPlayersOk(match, me)} className="h-14 w-full rounded-card bg-line font-medium text-bg disabled:opacity-40" onClick={onStart}>
              Spiel starten
            </button>
          ) : (
            <p className="text-sm text-muted">Alle müssen den Schiri und den Modus akzeptieren. Dann startet der Gastgeber.</p>
          )}
        </>
      ) : null}
      {playing ? (
        <div className="mt-4 space-y-3">
          <p className="font-display text-5xl"><Clock from={match.startedAt} /></p>
          {home && match.host ? (
            <Games
              only={home}
              onSaved={(input) => onSend(input.score || "fertig", input.winner === "opponent" ? "opponent" : "me")}
            />
          ) : null}
          {match.host ? (
            <ScorePad
              sport={sport || match.sport}
              format={format || match.format}
              onSend={onSend}
            />
          ) : (
            <p className="text-sm text-muted">Die Zeit läuft. Der Gastgeber schickt das Ergebnis, du bestätigst es im Messenger.</p>
          )}
          {filming ? <LivePoll matchId={match.id} /> : null}
          <button type="button" className="h-12 w-full rounded-card bg-surface text-sm" onClick={onAbort}>Abbrechen</button>
          <p className="text-xs text-muted">Kein Fairplay? Abbrechen öffnet danach die Bewertung.</p>
        </div>
      ) : null}
      {match.status === "result" ? <p className="mt-6 text-sm">Ergebnis {match.score} wartet auf Bestätigung im Messenger.</p> : null}
      </div>
      {joinOpen ? (
        <JoinSheet
          matchId={match.id}
          onClose={() => setJoinOpen(false)}
          onJoin={(id) => {
            setJoinOpen(false);
            const found = boot.matches.find((m) => m.id === id);
            if (found) onOpenLobby(id);
          }}
        />
      ) : null}
      {setupOpen ? (
        <Sheet title="Spielmodus" onClose={() => setSetupOpen(false)}>
          <div className="flex items-center gap-2">
            <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-bg text-lg" onClick={() => sportRow.current?.scrollBy({ left: -180, behavior: "smooth" })} aria-label="Zurück">‹</button>
            <div ref={sportRow} className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
              {offeredSports.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="flex h-16 w-16 shrink-0 items-center justify-center text-2xl"
                  style={{
                    clipPath: "polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)",
                    background: sport === s.id ? "#e7ff6a" : "#141910",
                  }}
                  onClick={() => { setSport(s.id); setFormat(s.formats[0]); setAgreed({}); onSetup(s.id, s.formats[0], mode); }}
                  aria-label={s.label}
                >
                  {s.emoji}
                </button>
              ))}
            </div>
            <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-bg text-lg" onClick={() => sportRow.current?.scrollBy({ left: 180, behavior: "smooth" })} aria-label="Weiter">›</button>
          </div>
          {offeredSports.length ? null : <p className="text-sm text-muted">Dieser Platz hat keinen Spielmodus.</p>}
          {sport ? (
            <div className="flex flex-wrap gap-2">
              {formats.map((f) => (
                <button key={f} type="button" className={format === f ? "tab tab-on" : "tab"} onClick={() => { const next = f === "Unbegrenzt" ? "casual" : mode; setFormat(f); if (f === "Unbegrenzt") setMode("casual"); setAgreed({}); onSetup(sport, f, next); }}>{f}</button>
              ))}
            </div>
          ) : <p className="text-sm text-muted">Erst eine Sportart.</p>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={!sport} className={`h-12 rounded-card text-sm ${mode === "casual" ? "bg-line text-bg" : "bg-bg"}`} onClick={() => { setMode("casual"); setAgreed({}); if (sport) onSetup(sport, format, "casual"); }}>Casual</button>
            <button type="button" disabled={!sport || format === "Unbegrenzt"} className={`h-12 rounded-card text-sm disabled:opacity-40 ${mode === "ranked" ? "bg-line text-bg" : "bg-bg"}`} onClick={() => { setMode("ranked"); setAgreed({}); if (sport) onSetup(sport, format, "ranked"); }}>Rangliste</button>
          </div>
          <button type="button" disabled={!sport || !format} className="h-12 w-full rounded-card bg-line font-medium text-bg disabled:opacity-40" onClick={() => setSetupOpen(false)}>Fertig</button>
        </Sheet>
      ) : null}
    </div>
  );
}

function ScorePad({
  sport,
  format,
  onSend,
}: {
  sport: string;
  format: string;
  onSend: (score: string, winner: "me" | "opponent") => void;
}) {
  const rule = scoreRule(sport, format);
  const [mine, setMine] = useState(0);
  const [theirs, setTheirs] = useState(0);
  const [result, setResult] = useState<"me" | "opponent" | "draw" | "">("");
  const letters = ["H", "O", "R", "S", "E"];
  const done = rule.kind === "result"
    ? result === "me" || result === "opponent"
    : rule.kind === "horse"
      ? mine >= 5 || theirs >= 5
      : mine >= (rule.target ?? 5) && (rule.winBy ? mine - theirs >= rule.winBy : true) ||
        theirs >= (rule.target ?? 5) && (rule.winBy ? theirs - mine >= rule.winBy : true);
  const winner: "me" | "opponent" = result === "opponent" || theirs > mine ? "opponent" : "me";
  const label = rule.kind === "horse"
    ? `${letters.slice(0, mine).join("") || "–"}:${letters.slice(0, theirs).join("") || "–"}`
    : rule.kind === "result"
      ? result === "me" ? "1:0" : result === "opponent" ? "0:1" : "½:½"
      : `${mine}:${theirs}`;
  return (
    <div className="space-y-3">
      <p className="rounded-card bg-surface px-4 py-3 text-sm">{rule.text}</p>
      {rule.kind === "result" ? (
        <div className="grid grid-cols-3 gap-2">
          <button type="button" className={result === "me" ? "tab tab-on" : "tab"} onClick={() => setResult("me")}>Ich</button>
          <button type="button" className={result === "draw" ? "tab tab-on" : "tab"} onClick={() => setResult("draw")}>Remis</button>
          <button type="button" className={result === "opponent" ? "tab tab-on" : "tab"} onClick={() => setResult("opponent")}>Gast</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {([["Du", mine, setMine], ["Gast", theirs, setTheirs]] as const).map(([name, value, set]) => (
            <div key={name} className="rounded-card bg-surface p-3 text-center">
              <p className="text-xs text-muted">{name}</p>
              <p className="font-display text-4xl">{rule.kind === "horse" ? letters.slice(0, value).join("") || "–" : value}</p>
              <div className="mt-2 flex justify-center gap-2">
                <button type="button" className="h-10 w-10 rounded-full bg-bg" onClick={() => set((n) => Math.max(0, n - 1))}>–</button>
                <button type="button" className="h-10 w-10 rounded-full bg-line text-bg" onClick={() => set((n) => n + 1)}>+</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={!done || result === "draw"}
        className="h-12 w-full rounded-card bg-line font-medium text-bg disabled:opacity-40"
        onClick={() => onSend(label, winner)}
      >
        {done && result !== "draw" ? `${label} senden` : "Noch kein Ergebnis"}
      </button>
    </div>
  );
}

function ReadyRow({ name, ready, onReady }: { name: string; ready: boolean; onReady: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-card bg-surface px-3 py-2">
      <span className="font-medium">{name}</span>
      <button type="button" disabled={ready} className={`h-9 rounded-full px-3 text-xs font-medium ${ready ? "bg-line text-bg" : "bg-bg text-fg"}`} onClick={onReady}>
        {ready ? "Ready" : "Ready?"}
      </button>
    </div>
  );
}

function Clock({ from }: { from: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const start = from ? new Date(from).getTime() : now;
  const seconds = Math.max(0, Math.floor((now - start) / 1000));
  const min = Math.floor(seconds / 60);
  return <>{String(min).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</>;
}

function ProfileView({
  boot,
  name,
  startOpen,
  onClose,
  onFollow,
}: {
  boot: Bootstrap;
  name: string;
  startOpen?: boolean;
  onClose: () => void;
  onFollow: (id: string, name: string, on: boolean) => Promise<void>;
}) {
  const self = name === boot.profile.displayName;
  const npc = boot.npcs.find((n) => n.name === name);
  const figureId = self ? boot.profile.figureId : npc?.figureId ?? "nova";
  const src = FIGURES.find((f) => f.id === figureId)?.src;
  const fairplay = self ? boot.profile.fairplay : npc?.fairplay ?? 0;
  const skill = self ? boot.profile.skill : npc?.skill ?? 0;
  const votes = self ? boot.profile.votes : npc?.votes ?? 0;
  const id = self ? `user:${boot.profile.userId}` : npc ? `npc:${npc.id}` : `name:${name}`;
  const following = boot.following.some((p) => p.id === id || p.name === name);
  const games = boot.matches.filter((m) => (self || m.opponentLabel === name) && (m.status === "closed" || m.status === "aborted" || m.status === "void"));
  let wins = 0;
  let losses = 0;
  let aborts = 0;
  const points = new Map<string, { made: number; took: number }>();
  const modePoints = new Map<string, { made: number; took: number; wins: number; losses: number }>();
  const sportAborts = new Map<string, number>();
  const modeAborts = new Map<string, number>();
  const sportPlayed = new Map<string, number>();
  const modePlayed = new Map<string, number>();
  for (const game of games) {
    const mine = game.winner === "me";
    const won = self ? mine : !mine && game.winner === "opponent";
    const lost = self ? game.winner === "opponent" : mine;
    const aborted = game.aborted || game.status === "aborted" || game.status === "void";
    const key = `${game.sport}|${game.format}`;
    sportPlayed.set(game.sport, (sportPlayed.get(game.sport) ?? 0) + 1);
    modePlayed.set(key, (modePlayed.get(key) ?? 0) + 1);
    if (aborted) {
      aborts += 1;
      sportAborts.set(game.sport, (sportAborts.get(game.sport) ?? 0) + 1);
      modeAborts.set(key, (modeAborts.get(key) ?? 0) + 1);
    } else if (won) wins += 1;
    else if (lost) losses += 1;
    const pair = game.score.match(/(\d+)\s*(?::|zu)\s*(\d+)/i);
    if (pair && !aborted) {
      const a = Number(pair[1]);
      const b = Number(pair[2]);
      const made = self ? a : b;
      const took = self ? b : a;
      const row = points.get(game.sport) ?? { made: 0, took: 0 };
      row.made += made;
      row.took += took;
      points.set(game.sport, row);
      const modeRow = modePoints.get(key) ?? { made: 0, took: 0, wins: 0, losses: 0 };
      modeRow.made += made;
      modeRow.took += took;
      if (won) modeRow.wins += 1;
      else if (lost) modeRow.losses += 1;
      modePoints.set(key, modeRow);
    } else if (!aborted) {
      const modeRow = modePoints.get(key) ?? { made: 0, took: 0, wins: 0, losses: 0 };
      if (won) modeRow.wins += 1;
      else if (lost) modeRow.losses += 1;
      modePoints.set(key, modeRow);
    }
  }
  const decided = wins + losses;
  const winrate = decided ? Math.round((wins / decided) * 100) : 0;
  const total = wins + losses + aborts;
  const abortRate = total ? Math.round((aborts / total) * 100) : 0;
  const [open, setOpen] = useState(Boolean(startOpen));
  const [fairSheet, setFairSheet] = useState(false);
  const [skillSheet, setSkillSheet] = useState(false);
  const [sport, setSport] = useState("fussball");
  const [openMode, setOpenMode] = useState<string | null>(null);
  const [openRank, setOpenRank] = useState<string | null>(null);
  const formats = (SPORTS.find((s) => s.id === sport)?.formats ?? []) as readonly string[];
  const sportGames = games.filter((game) => game.sport === sport);
  const sportWins = sportGames.filter((game) => {
    const aborted = game.aborted || game.status === "aborted" || game.status === "void";
    if (aborted) return false;
    return self ? game.winner === "me" : game.winner === "opponent";
  }).length;
  const sportLosses = sportGames.filter((game) => {
    const aborted = game.aborted || game.status === "aborted" || game.status === "void";
    if (aborted || !game.winner) return false;
    return self ? game.winner === "opponent" : game.winner === "me";
  }).length;
  const sportDecided = sportWins + sportLosses;
  const sportRate = sportDecided ? Math.round((sportWins / sportDecided) * 100) : 0;
  const sportPts = points.get(sport) ?? { made: 0, took: 0 };
  const meKey = `user:${boot.profile.userId}`;
  function ladderOf(format: string) {
    return boot.board.filter((r) => r.format === format).slice().sort((a, b) => b.rating - a.rating);
  }
  function placeOf(format: string) {
    const at = ladderOf(format).findIndex((r) => r.playerKey === id || r.playerName === name);
    return at >= 0 ? at + 1 : null;
  }
  const rankLadder = openRank ? ladderOf(openRank) : [];
  const themAt = openRank ? rankLadder.findIndex((r) => r.playerKey === id || r.playerName === name) : -1;
  const meAt = openRank ? rankLadder.findIndex((r) => r.playerKey === meKey) : -1;
  const marks = [...new Set([themAt, meAt].filter((n) => n >= 0))];
  const windowIdx = marks.length
    ? [...new Set([Math.min(...marks) - 1, ...marks, Math.max(...marks) + 1])].filter((n) => n >= 0 && n < rankLadder.length).sort((a, b) => a - b)
    : [];
  const modeGames = openMode ? sportGames.filter((game) => game.format === openMode).slice().reverse() : [];
  const fairVotes = boot.received.filter((vote) => vote.targetKey === id);
  const profileTeam = teamOf(boot, id, name);
  return (
    <div className={startOpen ? "contents" : "fixed inset-0 z-50 mx-auto flex w-full max-w-md flex-col overflow-y-auto bg-bg text-fg"}>
      {startOpen ? null : (
      <>
      <header className="flex items-start justify-between px-4 pt-4">
        <button type="button" className="h-11 rounded-full bg-surface px-4 text-sm" onClick={onClose}>Zurück</button>
        {self ? null : (
          <button type="button" className={`h-11 rounded-full px-4 text-sm font-medium ${following ? "bg-surface" : "bg-line text-bg"}`} onClick={() => void onFollow(id, name, !following)}>
            {following ? "Folgst du" : "Folgen"}
          </button>
        )}
      </header>
      <div className="px-4 pt-4">
        <div className="flex items-end justify-between gap-3">
          <p className="font-display text-4xl leading-none">{name}</p>
          {profileTeam ? <Crest logo={profileTeam.logo} name={profileTeam.name} /> : null}
        </div>
        {profileTeam ? <p className="mt-1 text-xs text-muted">{profileTeam.name}</p> : null}
        <div className="mt-4 space-y-2">
          <Led label="Skill" value={skill} known={votes > 0 || Boolean(npc)} color="#2ec8ff" onClick={() => setSkillSheet(true)} />
          <Led label="Fairplay" value={fairplay} known={votes > 0 || Boolean(npc)} color="#3dff7a" onClick={() => setFairSheet(true)} />
          <Led label="Winrate" value={winrate} known={decided > 0} color="#ff5a2a" onClick={() => setOpen(true)} />
        </div>
      </div>
      <div className="mx-auto h-[26rem] w-full max-w-sm pb-24">
        {src ? <img src={src} alt="" className="figure-shot h-full w-full object-contain object-bottom" /> : null}
      </div>
      </>
      )}
      {open ? (
        <Sheet title="Nachschlagen" onClose={() => { setOpen(false); setOpenMode(null); setOpenRank(null); if (startOpen) onClose(); }}>
          <div className="flex gap-2 overflow-x-auto">
            {SPORTS.map((item) => (
              <button key={item.id} type="button" className={sport === item.id ? "tab tab-on shrink-0" : "tab shrink-0"} onClick={() => { setSport(item.id); setOpenMode(null); setOpenRank(null); }}>
                {item.emoji} {item.label}
              </button>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="py-2 font-medium"> </th>
                  <th className="py-2 font-medium">Gemacht</th>
                  <th className="py-2 font-medium">Kassiert</th>
                  <th className="py-2 font-medium">Winrate</th>
                  <th className="py-2 font-medium">Rang</th>
                  <th className="py-2 font-medium">Abbruch</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-border font-medium">
                  <td className="py-3">{sportLabel(sport)}</td>
                  <td>{sportPts.made}</td>
                  <td className="text-muted">{sportPts.took}</td>
                  <td>{sportDecided ? `${sportRate}%` : "–"} <span className="text-muted">/ {decided ? `${winrate}%` : "–"}</span></td>
                  <td className="text-muted">–</td>
                  <td>{total ? `${abortRate}%` : "–"} <span className="text-muted">gesamt</span></td>
                </tr>
                {formats.map((format) => {
                  const row = modePoints.get(`${sport}|${format}`) ?? { made: 0, took: 0, wins: 0, losses: 0 };
                  const decidedMode = row.wins + row.losses;
                  const played = modePlayed.get(`${sport}|${format}`) ?? 0;
                  const abort = played ? Math.round(((modeAborts.get(`${sport}|${format}`) ?? 0) / played) * 100) : 0;
                  const place = placeOf(format);
                  return (
                    <tr key={format} className="border-t border-border">
                      <td className="py-3">
                        <button type="button" className="text-left underline decoration-border underline-offset-4" onClick={() => setOpenMode(format)}>
                          {format}
                        </button>
                      </td>
                      <td>{row.made}</td>
                      <td className="text-muted">{row.took}</td>
                      <td>{decidedMode ? `${Math.round((row.wins / decidedMode) * 100)}%` : "–"}</td>
                      <td>
                        <button type="button" className="underline decoration-border underline-offset-4" onClick={() => setOpenRank(format)}>
                          {place ? `Platz ${place}` : "–"}
                        </button>
                      </td>
                      <td>{played ? `${abort}%` : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {openMode ? (
            <Sheet title={openMode} onClose={() => setOpenMode(null)}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="py-2 font-medium">Spiel</th>
                    <th className="py-2 font-medium">Ergebnis</th>
                  </tr>
                </thead>
                <tbody>
                  {modeGames.length ? modeGames.map((game) => {
                    const mine = game.winner === "me";
                    const won = self ? mine : game.winner === "opponent";
                    const label = game.aborted || game.status === "aborted" ? "Abbruch" : game.status === "void" ? "Nichtig" : won ? "Sieg" : game.winner ? "Niederlage" : game.score;
                    return (
                      <tr key={game.id} className="border-t border-border">
                        <td className="py-3">{sportLabel(game.sport)} · {game.mode === "ranked" ? "Rangliste" : "Casual"}</td>
                        <td>{label}{game.score ? ` · ${game.score}` : ""}</td>
                      </tr>
                    );
                  }) : (
                    <tr>
                      <td className="py-3 text-muted" colSpan={2}>Noch kein Spiel in diesem Modus.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Sheet>
          ) : null}
          {openRank ? (
            <Sheet title={`Rang · ${openRank}`} onClose={() => setOpenRank(null)}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="py-2 font-medium">Platz</th>
                    <th className="py-2 font-medium">Spieler</th>
                    <th className="py-2 text-right font-medium">Elo</th>
                  </tr>
                </thead>
                <tbody>
                  {windowIdx.length ? windowIdx.map((index, i) => {
                    const prev = windowIdx[i - 1];
                    const row = rankLadder[index];
                    const mine = row.playerKey === meKey;
                    const theirs = !mine && (row.playerKey === id || row.playerName === name);
                    const gap = prev !== undefined && index - prev > 1;
                    return (
                      <Fragment key={row.playerKey}>
                        {gap ? (
                          <tr>
                            <td className="py-2 text-muted" colSpan={3}>…</td>
                          </tr>
                        ) : null}
                        <tr className={`border-t border-border ${mine ? "text-line" : theirs ? "font-medium" : "text-muted"}`}>
                          <td className="py-3">{index + 1}</td>
                          <td>{mine ? "Du" : row.playerName}</td>
                          <td className="text-right">{row.rating}</td>
                        </tr>
                      </Fragment>
                    );
                  }) : (
                    <tr>
                      <td className="py-3 text-muted" colSpan={3}>Noch nicht in dieser Rangliste.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </Sheet>
          ) : null}
        </Sheet>
      ) : null}
      {fairSheet ? (
        <Sheet title="Fairplay" onClose={() => setFairSheet(false)}>
          <p className="text-sm text-muted">
            Schnitt aus {fairVotes.length || votes} {(fairVotes.length || votes) === 1 ? "Bewertung" : "Bewertungen"}.
            {votes ? ` Fairplay ${fairplay} · Skill ${skill}.` : ""}
          </p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-medium">Von</th>
                <th className="py-2 font-medium">Fair</th>
                <th className="py-2 font-medium">Skill</th>
                <th className="py-2 font-medium">gg?</th>
              </tr>
            </thead>
            <tbody>
              {fairVotes.length ? fairVotes.map((vote) => (
                <tr key={vote.id} className="border-t border-border">
                  <td className="py-3">{vote.fromName}</td>
                  <td>{vote.fairplay}</td>
                  <td>{vote.skill}</td>
                  <td className="text-muted">{vote.comment}</td>
                </tr>
              )) : (
                <tr>
                  <td className="py-3 text-muted" colSpan={4}>Noch keine einzelne Bewertung.</td>
                </tr>
              )}
            </tbody>
          </table>
        </Sheet>
      ) : null}
      {skillSheet ? (
        <Sheet title="Skill" onClose={() => setSkillSheet(false)}>
          <p className="text-sm text-muted">Letzte Skill-Werte und das Spiel dazu.</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-medium">Skill</th>
                <th className="py-2 font-medium">Von</th>
                <th className="py-2 font-medium">Spiel</th>
              </tr>
            </thead>
            <tbody>
              {fairVotes.length ? fairVotes.map((vote) => (
                <tr key={vote.id} className="border-t border-border">
                  <td className="py-3">{vote.skill}</td>
                  <td>{vote.fromName}</td>
                  <td className="text-muted">{vote.sport ? `${sportLabel(vote.sport)} · ${vote.format}` : "–"}{vote.score ? ` · ${vote.score}` : ""} gegen {vote.fromName}</td>
                </tr>
              )) : (
                <tr>
                  <td className="py-3 text-muted" colSpan={3}>Noch kein Skill-Wert.</td>
                </tr>
              )}
            </tbody>
          </table>
        </Sheet>
      ) : null}
    </div>
  );
}

function Led({ label, value, known, color, onClick, compact }: { label: string; value: number; known: boolean; color: string; onClick?: () => void; compact?: boolean }) {
  const steps = compact ? 16 : 28;
  const lit = known ? Math.round((Math.max(0, Math.min(100, value)) / 100) * steps) : 0;
  const body = (
    <>
      <span className={compact ? "w-14 shrink-0 text-left text-[9px] tracking-tight text-muted" : "w-16 shrink-0 text-left text-[10px] tracking-tight text-muted"}>{label.toUpperCase()}</span>
      <span className={compact ? "flex h-1.5 min-w-0 flex-1 gap-px" : "flex h-2.5 min-w-0 flex-1 gap-px"}>
        {Array.from({ length: steps }, (_, i) => (
          <span
            key={i}
            className="min-w-0 flex-1"
            style={{ background: i < lit ? color : "#1a2216", boxShadow: i < lit ? `0 0 4px ${color}` : undefined }}
          />
        ))}
      </span>
      <span className={compact ? "w-6 shrink-0 text-right font-display text-sm leading-none" : "w-8 shrink-0 text-right font-display text-xl leading-none"} style={{ color: known ? color : undefined }}>{known ? value : "–"}</span>
    </>
  );
  const frame = compact ? "flex w-full items-center gap-1.5" : "flex w-full items-center gap-2";
  if (!onClick) return <div className={frame}>{body}</div>;
  return (
    <button type="button" className={frame} onClick={onClick}>
      {body}
    </button>
  );
}

function RateDialog({
  name,
  onLater,
  onSubmit,
}: {
  name: string;
  onLater: () => void;
  onSubmit: (fairplay: number, skill: number, comment: string) => void;
}) {
  const [fairplay, setFairplay] = useState(80);
  const [skill, setSkill] = useState(80);
  const [comment, setComment] = useState("");
  return (
    <Sheet title={`Fairplay · ${name}`} locked onBackdrop={onLater}>
      <p className="text-sm text-muted">Pflicht. 0 bis 100. Raus-Tippen legt sie in den Messenger.</p>
      <label className="block text-sm">
        Fairplay {fairplay}
        <input className="mt-1 w-full" type="range" min={0} max={100} value={fairplay} onChange={(e) => setFairplay(Number(e.target.value))} />
      </label>
      <label className="block text-sm">
        Skill {skill}
        <input className="mt-1 w-full" type="range" min={0} max={100} value={skill} onChange={(e) => setSkill(Number(e.target.value))} />
      </label>
      <textarea className="field h-24 py-3" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="gg?" />
      <button type="button" disabled={!comment.trim()} className="h-12 w-full rounded-card bg-line font-medium text-bg disabled:opacity-40" onClick={() => onSubmit(fairplay, skill, comment.trim())}>
        Bewertung speichern
      </button>
    </Sheet>
  );
}

function Ranks({ boot, onProfile, onChange }: { boot: Bootstrap; onProfile: (name: string) => void; onChange: () => Promise<void> }) {
  const [board, setBoard] = useState<"player" | "team">("player");
  const [sport, setSport] = useState("fussball");
  const sportSpec = SPORTS.find((s) => s.id === sport) ?? SPORTS[0];
  const [format, setFormat] = useState<string>(sportSpec.formats[0]);
  const activeFormat = (sportSpec.formats as readonly string[]).includes(format) ? format : sportSpec.formats[0];
  const [scope, setScope] = useState<"global" | "city" | "court">("global");
  const cities = [...new Set(boot.venues.map((v) => v.city))].sort();
  const [city, setCity] = useState(cities[0] ?? "Berlin");
  const courts = boot.venues.filter((v) => v.sports.split(",").includes(sport));
  const [courtQuery, setCourtQuery] = useState("");
  const foundCourts = courts.filter((v) => v.name.toLowerCase().includes(courtQuery.trim().toLowerCase()));
  const [court, setCourt] = useState(courts[0]?.id ?? "");
  const courtId = courts.some((v) => v.id === court) ? court : (foundCourts[0]?.id ?? courts[0]?.id ?? "");
  const rows = (
    scope === "global"
      ? boot.board.filter((r) => r.format === activeFormat)
      : boot.scopes.filter(
          (r) => r.format === activeFormat && r.scope === scope && r.scopeId === (scope === "city" ? city : courtId),
        )
  )
    .slice()
    .sort((a, b) => b.rating - a.rating || a.playerName.localeCompare(b.playerName));
  const me = `user:${boot.profile.userId}`;
  const teamRows = boot.teams
    .map((team) => {
      const result = team.results.find((r) => r.sport === sport);
      const cityPlays = team.plays.filter((p) => boot.venues.find((v) => v.id === p.place)?.city === city).reduce((s, p) => s + p.count, 0);
      const courtPlays = team.plays.find((p) => p.place === courtId)?.count ?? 0;
      return { team, result, cityPlays, courtPlays };
    })
    .filter((row) => {
      if (!row.result) return false;
      if (scope === "city") return row.cityPlays > 0;
      if (scope === "court") return row.courtPlays > 0;
      return true;
    })
    .sort((a, b) => b.team.rating - a.team.rating || a.team.name.localeCompare(b.team.name));
  const [matchOpen, setMatchOpen] = useState(false);
  const [opponent, setOpponent] = useState("");
  const [outcome, setOutcome] = useState<"win" | "loss">("win");
  const [matchMode, setMatchMode] = useState<"ranked" | "casual">("ranked");
  const ownTeam = boot.teams.find((t) => t.mine) ?? null;
  function statsOf(playerKey: string, playerName: string) {
    const npc = boot.npcs.find((n) => `npc:${n.id}` === playerKey || n.name === playerName);
    const self = playerKey === me || playerName === boot.profile.displayName;
    const votes = boot.received.filter((v) => v.targetKey === playerKey);
    const fair = self ? boot.profile.fairplay : npc?.fairplay ?? (votes.length ? Math.round(votes.reduce((s, v) => s + v.fairplay, 0) / votes.length) : null);
    const skill = self ? boot.profile.skill : npc?.skill ?? (votes.length ? Math.round(votes.reduce((s, v) => s + v.skill, 0) / votes.length) : null);
    const games = boot.matches.filter((m) => m.format === activeFormat && m.mode === "ranked" && (m.status === "closed" || m.status === "aborted" || m.status === "void") && (self || m.opponentLabel === playerName || m.opponentKey === playerKey));
    let wins = 0;
    let losses = 0;
    let aborts = 0;
    for (const game of games) {
      const aborted = game.aborted || game.status === "aborted" || game.status === "void";
      if (aborted) {
        aborts += 1;
        continue;
      }
      const won = self ? (game.host ? game.winner === "me" : game.winner === "opponent") : game.winner === "opponent";
      if (won) wins += 1;
      else if (game.winner) losses += 1;
    }
    const decided = wins + losses;
    const played = decided + aborts;
    return {
      fair,
      skill,
      winrate: decided ? Math.round((wins / decided) * 100) : null,
      abort: played ? Math.round((aborts / played) * 100) : null,
      wins,
      losses,
    };
  }
  return (
    <section className="px-4 pt-6 pb-28">
      <p className="font-display text-3xl">Ränge</p>
      <div className="mt-3 flex gap-2">
        <button type="button" className={board === "player" ? "tab tab-on" : "tab"} onClick={() => setBoard("player")}>Spieler</button>
        <button type="button" className={board === "team" ? "tab tab-on" : "tab"} onClick={() => setBoard("team")}>Teams</button>
      </div>
      <p className="mt-2 text-sm text-muted">{board === "team" ? "Platz folgt der Team-Elo aus Ranglisten-Matches." : "Platz folgt der Elo in diesem Spielmodus. Nur bestätigte Ranglisten-Spiele."}</p>
      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2">
        {SPORTS.map((item) => {
          const active = sport === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSport(item.id);
                if (!(item.formats as readonly string[]).includes(format)) setFormat(item.formats[0]);
              }}
              className="flex h-16 w-20 shrink-0 items-center justify-center text-xl"
              style={{
                clipPath: "polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)",
                background: active ? "#e7ff6a" : "#1c2418",
              }}
              aria-label={item.label}
            >
              {item.emoji}
            </button>
          );
        })}
      </div>
      {board === "player" ? (
      <div className="mt-3 flex gap-2 overflow-x-auto">
        {sportSpec.formats.map((mode) => (
          <button key={mode} type="button" className={activeFormat === mode ? "tab tab-on shrink-0" : "tab shrink-0"} onClick={() => setFormat(mode)}>
            {mode}
          </button>
        ))}
      </div>
      ) : ownTeam ? (
        <button type="button" className="mt-3 h-11 rounded-card bg-line px-4 text-sm font-medium text-bg" onClick={() => setMatchOpen(true)}>Match werten</button>
      ) : null}
      <div className="mt-3 flex gap-2">
        {(
          [
            ["global", "Global"],
            ["city", "Stadt"],
            ["court", "Court"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={scope === id ? "tab tab-on" : "tab"} onClick={() => setScope(id)}>
            {label}
          </button>
        ))}
      </div>
      {scope === "city" ? (
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {cities.map((name) => (
            <button key={name} type="button" className={city === name ? "tab tab-on shrink-0" : "tab shrink-0"} onClick={() => setCity(name)}>
              {name}
            </button>
          ))}
        </div>
      ) : null}
      {scope === "court" ? (
        <div className="mt-3 space-y-2">
          <input
            className="field"
            value={courtQuery}
            onChange={(e) => setCourtQuery(e.target.value)}
            placeholder="Court suchen"
          />
          <div className="flex gap-2 overflow-x-auto">
            {foundCourts.length ? foundCourts.map((v) => (
              <button key={v.id} type="button" className={courtId === v.id ? "tab tab-on shrink-0" : "tab shrink-0"} onClick={() => setCourt(v.id)}>
                {v.name}
              </button>
            )) : <p className="text-sm text-muted">Kein Court gefunden.</p>}
          </div>
        </div>
      ) : null}
      <div className="mt-4 overflow-x-auto">
        {board === "team" ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-2 font-medium"> </th>
                <th className="py-2 font-medium">Team</th>
                <th className="py-2 font-medium">Elo</th>
                <th className="py-2 font-medium">S/N</th>
              </tr>
            </thead>
            <tbody>
              {teamRows.length ? teamRows.map((row, i) => (
                <tr key={row.team.id} className={`border-t border-border ${row.team.mine ? "text-line" : ""}`}>
                  <td className="py-3">{i + 1}</td>
                  <td>
                    <span className="flex items-center gap-2">
                      <Crest logo={row.team.logo} name={row.team.name} />
                      <span className="ml-2">{row.team.name}</span>
                    </span>
                  </td>
                  <td>{row.team.rating}</td>
                  <td className="text-muted">{row.result?.wins ?? 0}/{row.result?.losses ?? 0}</td>
                </tr>
              )) : (
                <tr><td className="py-3 text-muted" colSpan={4}>Noch kein Team in diesem Ausschnitt.</td></tr>
              )}
            </tbody>
          </table>
        ) : (
        <table className="w-full min-w-[36rem] text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="py-2 font-medium"> </th>
              <th className="py-2 font-medium">Spieler</th>
              <th className="py-2 font-medium">Elo</th>
              <th className="py-2 font-medium">Winrate</th>
              <th className="py-2 font-medium">S/N</th>
              <th className="py-2 font-medium">Fairplay</th>
              <th className="py-2 font-medium">Skill</th>
              <th className="py-2 font-medium">Abbruch</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? rows.map((r, i) => {
              const mine = r.playerKey === me;
              const stats = statsOf(r.playerKey, r.playerName);
              return (
                <tr key={r.playerKey + activeFormat} className={`border-t border-border ${mine ? "text-line" : ""}`}>
                  <td className="py-3">{i + 1}</td>
                  <td>
                    <button type="button" className="text-left underline decoration-border underline-offset-4" onClick={() => onProfile(r.playerName)}>
                      {mine ? "Du" : r.playerName}
                    </button>
                  </td>
                  <td>{r.rating}</td>
                  <td>{stats.winrate === null ? "–" : `${stats.winrate}%`}</td>
                  <td className="text-muted">{stats.wins}/{stats.losses}</td>
                  <td>{stats.fair ?? "–"}</td>
                  <td>{stats.skill ?? "–"}</td>
                  <td>{stats.abort === null ? "–" : `${stats.abort}%`}</td>
                </tr>
              );
            }) : (
              <tr>
                <td className="py-3 text-muted" colSpan={8}>Noch keine Elo in diesem Ausschnitt.</td>
              </tr>
            )}
          </tbody>
        </table>
        )}
      </div>
      {matchOpen && ownTeam ? (
        <Sheet title={`Match · ${ownTeam.name}`} onClose={() => setMatchOpen(false)}>
          <form
            className="space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await logTeamMatch({ data: { teamId: ownTeam.id, sport, opponent, outcome, mode: matchMode } });
              setOpponent("");
              setMatchOpen(false);
              await onChange();
            }}
          >
            <p className="text-sm text-muted">Nur gemeinsame Team-Matches zählen.</p>
            <input className="field" value={opponent} onChange={(e) => setOpponent(e.target.value)} placeholder="Gegnerisches Team" />
            <div className="flex gap-2">
              <button type="button" className={outcome === "win" ? "tab tab-on" : "tab"} onClick={() => setOutcome("win")}>Sieg</button>
              <button type="button" className={outcome === "loss" ? "tab tab-on" : "tab"} onClick={() => setOutcome("loss")}>Niederlage</button>
              <button type="button" className={matchMode === "ranked" ? "tab tab-on" : "tab"} onClick={() => setMatchMode(matchMode === "ranked" ? "casual" : "ranked")}>
                {matchMode === "ranked" ? "Rangliste" : "Casual"}
              </button>
            </div>
            <button type="submit" className="h-12 w-full rounded-card bg-line font-medium text-bg">Fürs Team werten</button>
          </form>
        </Sheet>
      ) : null}
    </section>
  );
}

function Teams({ boot, here, onChange, onProfile }: { boot: Bootstrap; here: { lat: number; lng: number }; onChange: () => Promise<void>; onProfile: (name: string) => void }) {
  const mine = boot.teams.filter((t) => t.mine);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const team = boot.teams.find((t) => t.id === picked) ?? null;
  const [sheet, setSheet] = useState<"neu" | "name" | "logo" | "invite" | null>(null);
  const [name, setName] = useState("");
  const [playerQuery, setPlayerQuery] = useState("");
  const [sent, setSent] = useState("");
  const q = query.trim().toLowerCase();
  const suggestions = boot.teams
    .map((item) => {
      const near = item.plays
        .map((play) => boot.venues.find((v) => v.id === play.place))
        .filter((v): v is NonNullable<typeof v> => Boolean(v))
        .map((venue) => ({ venue, km: haversine(here, venue) / 1000 }))
        .sort((a, b) => a.km - b.km)[0];
      return { item, near };
    })
    .filter(({ item, near }) => item.recruiting && !item.mine && (q ? item.name.toLowerCase().includes(q) : Boolean(near && near.km < 8)))
    .sort((a, b) => (a.near?.km ?? 99) - (b.near?.km ?? 99));
  function face(member: { name: string; personKey: string }) {
    if (member.personKey === `user:${boot.profile.userId}` || member.name === boot.profile.displayName) {
      return FIGURES.find((f) => f.id === boot.profile.figureId)?.src;
    }
    const npc = boot.npcs.find((n) => `npc:${n.id}` === member.personKey || n.name === member.name);
    return npc ? FIGURES.find((f) => f.id === npc.figureId)?.src : undefined;
  }
  if (!team) {
    return (
      <section className="px-4 pt-6 pb-28">
        <p className="font-display text-4xl leading-none">Teams</p>
        <div className="mt-4 flex gap-2">
          <input className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Team suchen" />
          <button type="button" className="h-12 shrink-0 rounded-card bg-line px-4 font-medium text-bg" onClick={() => setSheet("neu")}>
            Erstellen
          </button>
        </div>
        {mine[0] ? (
          <button type="button" className="mt-3 flex w-full items-center gap-3 rounded-card bg-surface p-3 text-left" onClick={() => setPicked(mine[0].id)}>
            <Crest logo={mine[0].logo} name={mine[0].name} />
            <span>
              <span className="block font-medium">{mine[0].name}</span>
              <span className="text-xs text-muted">Dein Team</span>
            </span>
          </button>
        ) : null}
        <p className="mt-5 text-sm text-muted">Suchen Mitglieder in der Nähe</p>
        <ul className="mt-2 space-y-2">
          {suggestions.length ? suggestions.map(({ item, near }) => (
            <li key={item.id}>
              <button type="button" className="flex w-full items-center gap-3 rounded-card bg-surface p-3 text-left" onClick={() => setPicked(item.id)}>
                <Crest logo={item.logo} name={item.name} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{item.name}</span>
                  <span className="text-xs text-muted">{near ? `${near.venue.name} · ${near.km < 1 ? `${Math.round(near.km * 1000)} m` : `${near.km.toFixed(1)} km`}` : "Sucht Mitglieder"}</span>
                </span>
              </button>
            </li>
          )) : <li className="text-sm text-muted">Kein Team in der Nähe sucht gerade.</li>}
        </ul>
        {sheet === "neu" ? (
          <Sheet title="Neues Team" center onClose={() => setSheet(null)}>
            <p className="text-sm text-muted">Du wirst Creator und erster Kapitän.</p>
            <form
              className="flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                await createTeam({ data: name });
                setName("");
                setSheet(null);
                await onChange();
              }}
            >
              <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Teamname" />
              <button type="submit" className="h-12 rounded-card bg-line px-4 font-medium text-bg">Anlegen</button>
            </form>
          </Sheet>
        ) : null}
      </section>
    );
  }
  return (
    <section className="px-4 pt-6 pb-28">
      <button type="button" className="h-11 rounded-full bg-surface px-4 text-sm" onClick={() => setPicked(null)}>Zurück</button>
      <div className="mt-4 overflow-hidden rounded-card bg-surface">
          <div className="flex items-center gap-4 px-4 pt-4">
            <button type="button" disabled={!team.mine} onClick={() => setSheet("logo")}>
              <Crest logo={team.logo} name={team.name} large />
            </button>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">{team.mine ? "Creator du" : "Fremdes Team"}</p>
              {team.mine ? (
                <button type="button" className="text-left" onClick={() => { setName(team.name); setSheet("name"); }}>
                  <h2 className="font-display text-4xl leading-none">{team.name}</h2>
                  <span className="text-xs text-muted">Name ändern</span>
                </button>
              ) : <h2 className="font-display text-4xl leading-none">{team.name}</h2>}
            </div>
          </div>
          <div className="mt-4 flex gap-3 overflow-x-auto px-4 pb-4">
            {team.members.length ? team.members.map((member) => {
              const src = face(member);
              const card = (
                <>
                  <span className={`relative grid h-28 w-20 place-items-end overflow-hidden rounded-card bg-bg ${member.role === "captain" ? "ring-2 ring-line" : ""}`}>
                    {src ? <img src={src} alt="" className="h-full w-full object-cover object-top" /> : <span className="mb-8 font-display text-2xl">{member.name.slice(0, 1)}</span>}
                    {member.role === "captain" ? <span className="absolute top-1 left-1 rounded-full bg-line px-1.5 text-[9px] font-medium text-bg">C</span> : null}
                  </span>
                  <span className="mt-1 block w-20 truncate text-center text-[11px]">{member.name.split(" ")[0]}</span>
                </>
              );
              return (
                <div key={member.personKey + member.name} className="relative shrink-0">
                  <button type="button" onClick={() => onProfile(member.name)}>{card}</button>
                  {team.mine && member.name !== boot.profile.displayName ? (
                    <button
                      type="button"
                      className="absolute top-1 right-1 h-6 w-6 rounded-full bg-bg text-[10px] font-medium"
                      onClick={async () => {
                        await setTeamRole({ data: { teamId: team.id, name: member.name, captain: member.role !== "captain" } });
                        await onChange();
                      }}
                    >
                      C
                    </button>
                  ) : null}
                </div>
              );
            }) : <p className="text-sm text-muted">Noch niemand im Kader.</p>}
          </div>
          {team.mine ? (
            <div className="px-4 pb-4">
              <button type="button" className="h-12 w-full rounded-card bg-line text-sm font-medium text-bg" onClick={() => { setPlayerQuery(""); setSent(""); setSheet("invite"); }}>Spieler einladen</button>
            </div>
          ) : (
            <p className="px-4 pb-4 text-xs text-muted">{team.recruiting ? "Sucht Mitglieder in der Nähe." : "Sucht gerade niemanden."}</p>
          )}
        </div>
      {sheet === "neu" ? (
        <Sheet title="Neues Team" center onClose={() => setSheet(null)}>
          <p className="text-sm text-muted">Du wirst Creator und erster Kapitän. Weitere Kapitäne setzt du im Kader.</p>
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await createTeam({ data: name });
              setName("");
              setSheet(null);
              await onChange();
            }}
          >
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Teamname" />
            <button type="submit" className="h-12 rounded-card bg-line px-4 font-medium text-bg">Anlegen</button>
          </form>
        </Sheet>
      ) : null}
      {sheet === "name" && team?.mine ? (
        <Sheet title="Name" onClose={() => setSheet(null)}>
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              await setTeamName({ data: { teamId: team.id, name } });
              setSheet(null);
              await onChange();
            }}
          >
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Teamname" />
            <button type="submit" className="h-12 rounded-card bg-line px-4 font-medium text-bg">Speichern</button>
          </form>
        </Sheet>
      ) : null}
      {sheet === "logo" && team?.mine ? (
        <Sheet title="Wappen" onClose={() => setSheet(null)}>
          <div className="grid grid-cols-3 gap-2">
            {CRESTS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`overflow-hidden rounded-card border ${team.logo === `crest:${item.id}` ? "border-line" : "border-border"}`}
                onClick={async () => {
                  await setTeamLogo({ data: { teamId: team.id, logo: `crest:${item.id}` } });
                  setSheet(null);
                  await onChange();
                }}
              >
                <img src={item.src} alt="" className="aspect-[2/3] w-full object-cover" />
              </button>
            ))}
          </div>
        </Sheet>
      ) : null}
      {sheet === "invite" && team?.mine ? (
        <Sheet title="Spieler einladen" onClose={() => setSheet(null)}>
          <input className="field" value={playerQuery} onChange={(e) => setPlayerQuery(e.target.value)} placeholder="Spieler suchen" />
          <ul className="space-y-2">
            {boot.npcs
              .filter((n) => !playerQuery.trim() || n.name.toLowerCase().includes(playerQuery.trim().toLowerCase()))
              .filter((n) => !team.members.some((m) => m.personKey === `npc:${n.id}` || m.name === n.name))
              .map((n) => (
                <li key={n.id} className="flex items-center gap-2">
                  <img src={FIGURES.find((f) => f.id === n.figureId)?.src} alt="" className="h-12 w-10 rounded-card object-cover" />
                  <span className="flex-1 text-sm">{n.name}</span>
                  <button
                    type="button"
                    className="h-10 rounded-card bg-line px-3 text-sm font-medium text-bg"
                    onClick={async () => {
                      await sendMessage({ data: { toId: `npc:${n.id}`, toName: n.name, body: `Einladung zu ${team.name}` } });
                      setSent(n.name);
                    }}
                  >
                    {sent === n.name ? "Gesendet" : "Einladen"}
                  </button>
                </li>
              ))}
          </ul>
        </Sheet>
      ) : null}
    </section>
  );
}

function GartenGrid() {
  const [cells, setCells] = useState<(string | null)[]>(Array(16).fill(null));
  const [picked, setPicked] = useState("🟩");
  const items = ["🟩", "⚽", "🪑", "🚩", "💡"];
  return (
    <div className="mt-4">
      <div className="grid grid-cols-4 gap-2">
        {cells.map((cell, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setCells((list) => list.map((c, j) => (j === i ? (c ? null : picked) : c)))}
            className="grid aspect-square place-items-center rounded-card bg-surface text-2xl"
          >
            {cell ?? ""}
          </button>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        {items.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setPicked(item)}
            className={`grid h-12 w-12 place-items-center rounded-full text-xl ${picked === item ? "bg-line" : "bg-surface"}`}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

function SettingsView({
  boot,
  locMode,
  onLoc,
  onName,
}: {
  boot: Bootstrap;
  locMode: "demo" | "gps";
  onLoc: (mode: "demo" | "gps") => void;
  onName: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(boot.profile.displayName);
  const [saved, setSaved] = useState("");
  const [notify, setNotify] = useState(true);
  const [sound, setSound] = useState(true);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setNotify(localStorage.getItem("jobo-notify") !== "0");
    setSound(localStorage.getItem("jobo-sound") !== "0");
  }, []);
  function toggle(key: "jobo-notify" | "jobo-sound", value: boolean) {
    localStorage.setItem(key, value ? "1" : "0");
    if (key === "jobo-notify") setNotify(value);
    else setSound(value);
  }
  return (
    <section className="px-4 pt-6 pb-28">
      <h1 className="font-display text-4xl leading-none">Setup</h1>
      <p className="mt-2 text-sm text-muted">Konto, Standort, Hinweise.</p>
      <form
        className="mt-6 space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const next = name.trim();
          if (!next) return;
          await onName(next);
          setSaved("Name gespeichert");
        }}
      >
        <label className="text-xs text-muted" htmlFor="jobo-name">Anzeigename</label>
        <div className="flex gap-2">
          <input id="jobo-name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={32} />
          <button type="submit" className="h-12 rounded-card bg-line px-4 font-medium text-bg">Speichern</button>
        </div>
      </form>
      {saved ? <p className="mt-2 text-xs text-line">{saved}</p> : null}
      <p className="mt-6 text-xs text-muted">Standort</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" className={`h-12 rounded-card text-sm font-medium ${locMode === "demo" ? "bg-line text-bg" : "bg-surface"}`} onClick={() => onLoc("demo")}>Demo-Platz</button>
        <button type="button" className={`h-12 rounded-card text-sm font-medium ${locMode === "gps" ? "bg-line text-bg" : "bg-surface"}`} onClick={() => onLoc("gps")}>Mein GPS</button>
      </div>
      <p className="mt-2 text-xs text-muted">{locMode === "demo" ? "Check-in am Bolzplatz, auch ohne echten Standort." : "Check-in nur, wenn du wirklich auf einem Platz stehst."}</p>
      <p className="mt-6 text-xs text-muted">Hinweise</p>
      <div className="mt-2 space-y-2">
        <button type="button" className="flex h-12 w-full items-center justify-between rounded-card bg-surface px-4 text-sm" onClick={() => toggle("jobo-notify", !notify)}>
          <span>Benachrichtigungen</span>
          <span className={notify ? "text-line" : "text-muted"}>{notify ? "An" : "Aus"}</span>
        </button>
        <button type="button" className="flex h-12 w-full items-center justify-between rounded-card bg-surface px-4 text-sm" onClick={() => toggle("jobo-sound", !sound)}>
          <span>Töne</span>
          <span className={sound ? "text-line" : "text-muted"}>{sound ? "An" : "Aus"}</span>
        </button>
      </div>
      <p className="mt-6 text-xs text-muted">Über</p>
      <div className="mt-2 rounded-card bg-surface px-4 py-3 text-sm">
        <p>JoBo Prototyp</p>
        <p className="mt-1 text-xs text-muted">Nur Ranglistenspiele zählen für Elo. Avatar änderst du in der Lobby.</p>
      </div>
    </section>
  );
}
