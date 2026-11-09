import { useState } from "react";
import { Heart } from "lucide-react";
import { FIGURES, sportLabel } from "@/lib/jobo/catalog";
import { addComment, createPost, dropFollower, importLink, setClose, setFollow, toggleLike } from "@/lib/jobo/server";
import type { Bootstrap, Post } from "@/lib/jobo/types";
import { QrSheet } from "@/components/jobo/QrSheet";
import type { QrPerson } from "@/lib/jobo/qr";

type Props = { boot: Bootstrap; onChange: () => Promise<void>; onChallenge: (person: QrPerson) => void; onProfile: (name: string) => void; onLive: (on: boolean) => Promise<void> };

function ago(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "gerade";
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60);
  if (h < 24) return `vor ${h} Std.`;
  return `vor ${Math.round(h / 24)} Tg.`;
}

function face(boot: Bootstrap, name: string) {
  if (name === boot.profile.displayName) return FIGURES.find((f) => f.id === boot.profile.figureId)?.src;
  const npc = boot.npcs.find((n) => n.name === name);
  return FIGURES.find((f) => f.id === npc?.figureId)?.src;
}

export function Social({ boot, onChange, onChallenge, onProfile, onLive }: Props) {
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState(false);
  const [story, setStory] = useState<Post | null>(null);
  const [talk, setTalk] = useState<Post | null>(null);
  const [query, setQuery] = useState("");
  const [liveStory, setLiveStory] = useState<{ name: string; sport: string } | null>(null);
  const stories = boot.posts.filter((p) => p.kind === "story");
  const feed = boot.posts.filter((p) => p.kind !== "story");
  const followed = new Set(boot.following.map((p) => p.name));
  const liveStories = boot.live.filter((person) => followed.has(person.name));
  const people = [...boot.npcs.map((n) => n.name), ...boot.following.map((p) => p.name), ...boot.followers.map((p) => p.name), ...boot.posts.map((p) => p.authorName)];
  const hits = [...new Set(people)].filter((name) => query.trim() && name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 6);

  return (
    <section className="pb-28">
      <div className="flex items-center justify-between px-4 pt-6">
        <p className="font-display text-3xl">Social</p>
        <div className="flex gap-2">
          <button type="button" className={`h-11 rounded-card px-4 text-sm ${boot.filming ? "bg-line font-medium text-bg" : "bg-surface"}`} onClick={() => void onLive(!boot.filming)}>
            {boot.filming ? "Live" : "Live gehen"}
          </button>
          <button type="button" className="h-11 rounded-card bg-surface px-4 text-sm" onClick={() => setQr(true)}>
            QR
          </button>
          <button type="button" className="h-11 rounded-card bg-line px-4 text-sm font-medium text-bg" onClick={() => setOpen(true)}>
            Neu
          </button>
        </div>
      </div>
      <div className="px-4 pt-4">
        <input className="field" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Profil suchen" />
        {hits.length ? (
          <ul className="mt-2 space-y-2">
            {hits.map((name) => (
              <li key={name}>
                <button type="button" className="flex h-12 w-full items-center rounded-card bg-surface px-3 text-left text-sm" onClick={() => { onProfile(name); setQuery(""); }}>
                  {name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <Friends boot={boot} onChange={onChange} onProfile={onProfile} />
      </div>
      <div className="mt-4 flex gap-4 overflow-x-auto px-4">
        {liveStories.map((person) => (
          <div key={`live-${person.name}`} className="w-16 shrink-0 text-center">
            <button type="button" onClick={() => setLiveStory(person)} className="w-full">
              <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-full border-2 border-line bg-surface">
                {face(boot, person.name) ? <img src={face(boot, person.name)} alt="" className="h-full w-full object-cover" /> : <span className="text-xs">{person.name.slice(0, 1)}</span>}
              </span>
            </button>
            <button type="button" className="mt-1 block w-full truncate text-xs" onClick={() => onProfile(person.name)}>{person.name.split(" ")[0]}</button>
            <span className="block text-xs text-line">Live</span>
          </div>
        ))}
        {stories.map((s) => {
          const close = boot.closeFriends.some((p) => p.name === s.authorName);
          return (
            <div key={s.id} className="w-16 shrink-0 text-center">
              <button type="button" onClick={() => setStory(s)} className="w-full">
                <span className={`grid h-16 w-16 place-items-center overflow-hidden rounded-full border-2 bg-surface ${close ? "border-line" : "border-border"}`}>
                  {face(boot, s.authorName) ? <img src={face(boot, s.authorName)} alt="" className="h-full w-full object-cover" /> : <span className="text-xs">{s.authorName.slice(0, 1)}</span>}
                </span>
              </button>
              <button type="button" className="mt-1 block w-full truncate text-xs" onClick={() => onProfile(s.authorName)}>{s.authorName.split(" ")[0]}</button>
              {close ? <span className="block text-xs text-line">Eng</span> : null}
            </div>
          );
        })}
      </div>
      <ul className="mt-4">
        {boot.live.map((person) => (
          <li key={`live-post-${person.name}`} className="border-t border-border py-3">
            <div className="flex items-center gap-3 px-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-surface">
                {face(boot, person.name) ? <img src={face(boot, person.name)} alt="" className="h-full w-full object-cover" /> : person.name.slice(0, 1)}
              </span>
              <span className="min-w-0 flex-1">
                <button type="button" className="block truncate text-left text-sm font-medium" onClick={() => onProfile(person.name)}>{person.name}</button>
                <span className="text-xs text-line">Live</span>
              </span>
            </div>
            <p className="mt-2 px-4 text-sm">
              <span className="font-medium">{person.name.split(" ")[0]} </span>
              filmt {sportLabel(person.sport) || "gerade"}.
            </p>
          </li>
        ))}
        {feed.map((p) => (
          <PostCard key={p.id} boot={boot} post={p} onChange={onChange} onTalk={() => setTalk(p)} onProfile={onProfile} />
        ))}
      </ul>
      {qr ? (
        <QrSheet
          person={{ id: `user:${boot.profile.userId}`, name: boot.profile.displayName }}
          selfId={`user:${boot.profile.userId}`}
          canChallenge={Boolean(boot.checkinVenueId)}
          onClose={() => setQr(false)}
          onFollow={async (person) => {
            await setFollow({ data: { id: person.id, name: person.name, on: true } });
            await onChange();
            setQr(false);
          }}
          onChallenge={(person) => {
            setQr(false);
            onChallenge(person);
          }}
        />
      ) : null}
      {open ? <Composer onClose={() => setOpen(false)} onChange={onChange} /> : null}
      {story ? <StoryView post={story} boot={boot} onClose={() => setStory(null)} /> : null}
      {liveStory ? (
        <StoryView
          post={{
            id: 0,
            authorName: liveStory.name,
            body: `Live. Filmt ${sportLabel(liveStory.sport) || "gerade"}.`,
            code: null,
            kind: "story",
            createdAt: new Date().toISOString(),
            source: "",
            sourceUrl: null,
            imageUrl: null,
            likes: 0,
            liked: false,
          }}
          boot={boot}
          onClose={() => setLiveStory(null)}
        />
      ) : null}
      {talk ? <Comments boot={boot} post={talk} onClose={() => setTalk(null)} onChange={onChange} /> : null}
    </section>
  );
}

function PostCard({ boot, post, onChange, onTalk, onProfile }: { boot: Bootstrap; post: Post; onChange: () => Promise<void>; onTalk: () => void; onProfile: (name: string) => void }) {
  const notes = boot.comments.filter((c) => c.postId === post.id);
  const avatar = face(boot, post.authorName);
  const source = post.source === "instagram" ? "Instagram" : post.source === "x" ? "X" : "";
  return (
    <li className="border-t border-border py-3">
      <div className="flex items-center gap-3 px-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-surface">
          {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : post.authorName.slice(0, 1)}
        </span>
        <span className="min-w-0 flex-1">
          <button type="button" className="block truncate text-left text-sm font-medium" onClick={() => onProfile(post.authorName)}>{post.authorName}</button>
          <span className="text-xs text-muted">{source ? `${source} · ` : ""}{ago(post.createdAt)}</span>
        </span>
      </div>
      {post.imageUrl ? <Shot src={post.imageUrl} /> : null}
      <div className="mt-2 flex items-center gap-4 px-4">
        <button
          type="button"
          className={`flex items-center gap-1 text-sm ${post.liked ? "text-line" : "text-fg"}`}
          onClick={async () => {
            await toggleLike({ data: post.id });
            await onChange();
          }}
        >
          <Heart size={18} className={post.liked ? "fill-current" : ""} />
          {post.likes}
        </button>
        <button type="button" className="text-sm text-muted" onClick={onTalk}>
          {notes.length ? `${notes.length} Kommentare` : "Kommentar"}
        </button>
      </div>
      <p className="mt-2 px-4 text-sm">
        <span className="font-medium">{post.authorName.split(" ")[0]} </span>
        {post.body}
      </p>
      {post.code ? <p className="mt-1 px-4 text-xs text-line">Code {post.code}</p> : null}
      {post.sourceUrl ? (
        <a href={post.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 block px-4 text-xs text-muted">
          Auf {source} öffnen
        </a>
      ) : null}
      {notes[0] ? <p className="mt-1 px-4 text-sm text-muted">{notes[0].authorName.split(" ")[0]} {notes[0].body}</p> : null}
    </li>
  );
}

function Shot({ src }: { src: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return <img src={src} alt="" className="mt-3 aspect-square w-full object-cover" onError={() => setOk(false)} />;
}

function Composer({ onClose, onChange }: { onClose: () => void; onChange: () => Promise<void> }) {
  const [body, setBody] = useState("");
  const [code, setCode] = useState("");
  const [image, setImage] = useState("");
  const [link, setLink] = useState("");
  const [kind, setKind] = useState<"post" | "story">("post");
  const [error, setError] = useState("");
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-bg/80">
      <form
        className="w-full max-w-md space-y-2 rounded-t-card bg-bg px-4 pt-4 pb-8"
        onSubmit={async (e) => {
          e.preventDefault();
          await createPost({ data: { body, code, kind, imageUrl: image } });
          await onChange();
          onClose();
        }}
      >
        <div className="flex items-center justify-between">
          <p className="font-display text-2xl">Neu</p>
          <button type="button" className="text-sm text-muted" onClick={onClose}>Schließen</button>
        </div>
        <div className="flex gap-2">
          <button type="button" className={kind === "post" ? "tab tab-on" : "tab"} onClick={() => setKind("post")}>Post</button>
          <button type="button" className={kind === "story" ? "tab tab-on" : "tab"} onClick={() => setKind("story")}>Story</button>
        </div>
        <textarea className="field h-24 py-3" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Was läuft am Platz?" />
        <input className="field" value={image} onChange={(e) => setImage(e.target.value)} placeholder="Bild-Link, https, optional" />
        <input className="field" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Gefundener Code, optional" />
        <button type="submit" disabled={!body.trim()} className="h-12 w-full rounded-card bg-line font-medium text-bg disabled:opacity-40">Teilen</button>
        <p className="pt-2 text-sm text-muted">Oder einen fremden Post reinholen.</p>
        <input className="field" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Link von Instagram oder X" />
        {error ? <p className="text-sm text-line">{error}</p> : null}
        <button
          type="button"
          className="h-12 w-full rounded-card bg-surface"
          onClick={async () => {
            setError("");
            const result = await importLink({ data: link });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            await onChange();
            onClose();
          }}
        >
          Reinholen
        </button>
      </form>
    </div>
  );
}

function StoryView({ post, boot, onClose }: { post: Post; boot: Bootstrap; onClose: () => void }) {
  const avatar = face(boot, post.authorName);
  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-md flex-col bg-bg">
      <div className="flex items-center gap-3 px-4 pt-4">
        <span className="grid h-10 w-10 overflow-hidden rounded-full bg-surface">
          {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : null}
        </span>
        <p className="flex-1 text-sm font-medium">{post.authorName}</p>
        <button type="button" className="text-sm text-muted" onClick={onClose}>Schließen</button>
      </div>
      {post.imageUrl ? <Shot src={post.imageUrl} /> : <div className="flex-1" />}
      <p className="px-4 py-6 text-lg">{post.body}</p>
    </div>
  );
}

function Comments({ boot, post, onClose, onChange }: { boot: Bootstrap; post: Post; onClose: () => void; onChange: () => Promise<void> }) {
  const [body, setBody] = useState("");
  const notes = boot.comments.filter((c) => c.postId === post.id);
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-bg/80">
      <div className="w-full max-w-md rounded-t-card bg-bg px-4 pt-4 pb-8">
        <div className="flex items-center justify-between">
          <p className="font-display text-2xl">Kommentare</p>
          <button type="button" className="text-sm text-muted" onClick={onClose}>Schließen</button>
        </div>
        <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto">
          {notes.length ? notes.map((c) => (
            <li key={c.id} className="text-sm"><span className="font-medium">{c.authorName} </span>{c.body}</li>
          )) : <li className="text-sm text-muted">Noch kein Kommentar.</li>}
        </ul>
        <form
          className="mt-3 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            await addComment({ data: { postId: post.id, body } });
            setBody("");
            await onChange();
          }}
        >
          <input className="field" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Kommentar" />
          <button type="submit" disabled={!body.trim()} className="h-12 rounded-card bg-line px-4 text-sm font-medium text-bg disabled:opacity-40">Senden</button>
        </form>
      </div>
    </div>
  );
}

function Friends({ boot, onChange, onProfile }: { boot: Bootstrap; onChange: () => Promise<void>; onProfile: (name: string) => void }) {
  const [tab, setTab] = useState<"following" | "followers" | "close">("following");
  const list = tab === "following" ? boot.following : tab === "followers" ? boot.followers : boot.closeFriends;
  return (
    <div className="mt-4">
      <div className="flex gap-2">
        {(
          [
            ["following", `Following ${boot.following.length}`],
            ["followers", `Follower ${boot.followers.length}`],
            ["close", `Engere ${boot.closeFriends.length}`],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? "tab tab-on shrink-0" : "tab shrink-0"} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <ul className="mt-3 space-y-2">
        {list.length ? list.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-card bg-surface px-3 py-2">
            <Face boot={boot} name={p.name} />
            <button type="button" className="min-w-0 flex-1 truncate text-left text-sm" onClick={() => onProfile(p.name)}>{p.name}</button>
            {tab === "following" ? (
              <>
                <button type="button" className="tab" onClick={async () => { await setFollow({ data: { id: p.id, name: p.name, on: false } }); await onChange(); }}>
                  Folgst du
                </button>
                <button
                  type="button"
                  className={boot.closeFriends.some((c) => c.id === p.id) ? "tab tab-on" : "tab"}
                  onClick={async () => {
                    const on = !boot.closeFriends.some((c) => c.id === p.id);
                    await setClose({ data: { id: p.id, name: p.name, on } });
                    await onChange();
                  }}
                >
                  Eng
                </button>
              </>
            ) : null}
            {tab === "followers" ? (
              <button type="button" className="tab" onClick={async () => { await dropFollower({ data: p.id }); await onChange(); }}>
                Entfernen
              </button>
            ) : null}
            {tab === "close" ? (
              <button type="button" className="tab" onClick={async () => { await setClose({ data: { id: p.id, name: p.name, on: false } }); await onChange(); }}>
                Raus
              </button>
            ) : null}
          </li>
        )) : <li className="text-sm text-muted">{tab === "close" ? "Noch niemand enger. Eng geht nur bei Leuten, denen du folgst." : "Noch niemand."}</li>}
      </ul>
    </div>
  );
}

function Face({ boot, name }: { boot: Bootstrap; name: string }) {
  const src = face(boot, name);
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-bg text-xs">
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : name.slice(0, 1)}
    </span>
  );
}
