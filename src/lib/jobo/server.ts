import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { sportLabel } from "@/lib/jobo/catalog";
import type { Bootstrap, Comment, MailMessage, MatchInput, Npc, Person, Post, ScopeRow, Team, Venue } from "@/lib/jobo/types";

function num(v: unknown) {
  return typeof v === "number" ? v : Number(v);
}

function elo(ra: number, rb: number, score: number, games: number) {
  const k = games < 10 ? 40 : 24;
  const expected = 1 / (1 + 10 ** ((rb - ra) / 400));
  return Math.max(100, Math.round(ra + k * (score - expected)));
}

async function ensureRef(sql: Awaited<ReturnType<typeof getSql>>) {
  await sql`alter table matches add column if not exists ref_ok text not null default ''`;
  await sql`
    create table if not exists polls (
      id serial primary key,
      match_id integer not null,
      author_key text not null,
      author_name text not null,
      question text not null,
      created_at timestamptz not null default now()
    )
  `;
  await sql`
    create table if not exists poll_votes (
      poll_id integer not null,
      voter_key text not null,
      choice text not null,
      primary key (poll_id, voter_key)
    )
  `;
}

async function load(userId: string, displayName: string): Promise<Bootstrap> {
  const sql = await getSql();
  await ensureRef(sql);
  await sql`
    insert into profiles (user_id, display_name)
    values (${userId}, ${displayName})
    on conflict (user_id) do nothing
  `;
  const profiles = await sql<{
    user_id: string;
    display_name: string;
    figure_id: string;
    fairplay: number;
    skill: number;
    votes: number;
  }>`select user_id, display_name, figure_id, fairplay, skill, votes from profiles where user_id = ${userId}`;
  const profile = profiles[0];
  const userKey = `user:${userId}`;
  const ratedMe = await sql<{ id: number }>`select id from ratings where target_key = ${userKey} limit 1`;
  if (!ratedMe[0]) {
    await sql`
      insert into ratings (match_id, rater_id, target_key, target_label, fairplay, skill, comment) values
        (0, 'npc:n1', ${userKey}, ${displayName}, 92, 88, 'Pünktlich, klares Ergebnis.'),
        (0, 'npc:n2', ${userKey}, ${displayName}, 74, 81, 'Hat das Ergebnis erst abgelehnt.'),
        (0, 'npc:n7', ${userKey}, ${displayName}, 86, 90, 'gg, fair gespielt.')
    `;
    profile.fairplay = 84;
    profile.skill = 86;
    profile.votes = 3;
    await sql`update profiles set fairplay = 84, skill = 86, votes = 3 where user_id = ${userId}`;
  }
  const npcRated = await sql<{ id: number }>`select id from ratings where target_key like 'npc:%' limit 1`;
  if (!npcRated[0]) {
    await sql`
      insert into ratings (match_id, rater_id, target_key, target_label, fairplay, skill, comment) values
        (0, 'npc:n2', 'npc:n1', 'Lina Voss', 94, 72, 'Pünktlich, klares Ergebnis.'),
        (0, 'npc:n4', 'npc:n1', 'Lina Voss', 90, 76, 'gg, fair gespielt.'),
        (0, 'npc:n1', 'npc:n2', 'Omar Keita', 58, 92, 'Hat das Ergebnis erst abgelehnt.'),
        (0, 'npc:n3', 'npc:n2', 'Omar Keita', 64, 88, 'Stark, aber ungeduldig.'),
        (0, 'npc:n4', 'npc:n3', 'Kenan Aydin', 72, 84, 'Hart, aber korrekt.'),
        (0, 'npc:n1', 'npc:n3', 'Kenan Aydin', 68, 88, 'gg.'),
        (0, 'npc:n3', 'npc:n4', 'Jule Hart', 86, 74, 'Ruhig und fair.'),
        (0, 'npc:n5', 'npc:n4', 'Jule Hart', 82, 80, 'Klares Spiel.'),
        (0, 'npc:n6', 'npc:n5', 'Nia Berg', 96, 66, 'Sehr fair, geduldig.'),
        (0, 'npc:n4', 'npc:n5', 'Nia Berg', 94, 70, 'gg, sauber gespielt.'),
        (0, 'npc:n5', 'npc:n6', 'Theo Lang', 55, 90, 'Hat mitten im Satz aufgehört.'),
        (0, 'npc:n7', 'npc:n6', 'Theo Lang', 61, 86, 'Stark, wenig Geduld.'),
        (0, 'npc:n8', 'npc:n7', 'Sara Vogel', 88, 80, 'Pünktlich, klares Ergebnis.'),
        (0, 'npc:n1', 'npc:n7', 'Sara Vogel', 86, 82, 'gg.'),
        (0, 'npc:n7', 'npc:n8', 'Piet Holm', 74, 78, 'Fair, etwas langsam.'),
        (0, 'npc:n2', 'npc:n8', 'Piet Holm', 72, 80, 'Korrekt gespielt.')
    `;
  }
  const bare = await sql<{ id: number; rater_id: string; target_key: string; target_label: string }>`
    select id, rater_id, target_key, target_label from ratings where match_id = 0
  `;
  const sportOf: Record<string, string> = {
    "npc:n1": "fussball",
    "npc:n2": "fussball",
    "npc:n3": "basketball",
    "npc:n4": "basketball",
    "npc:n5": "tischtennis",
    "npc:n6": "tennis",
    "npc:n7": "padel",
    "npc:n8": "padel",
  };
  const formatOf: Record<string, string> = {
    fussball: "1 gegen 1",
    basketball: "1 gegen 1",
    tischtennis: "1 gegen 1",
    tennis: "1 gegen 1",
    padel: "1 gegen 1",
  };
  for (const row of bare) {
    const sport = sportOf[row.target_key] ?? "fussball";
    const created = await sql<{ id: number }>`
      insert into matches (creator_id, sport, format, mode, place, opponent_label, opponent_key, score, winner, status)
      values (${userId}, ${sport}, ${formatOf[sport] ?? "1 gegen 1"}, 'ranked', 'bolz', ${row.target_label}, ${row.target_key}, 'seed', 'opponent', 'closed')
      returning id
    `;
    if (created[0]) await sql`update ratings set match_id = ${created[0].id} where id = ${row.id}`;
  }
  await sql`update matches set score = 'seed' where score = '2:1' and status = 'closed' and place = 'bolz' and creator_id = ${userId} and id in (select match_id from ratings where match_id <> 0)`;
  const venues = await sql<{
    id: string;
    name: string;
    sports: string;
    lat: number;
    lng: number;
    radius_m: number;
    city: string;
  }>`select id, name, sports, lat, lng, radius_m, city from venues order by name`;
  const npcs = await sql<{
    id: string;
    venue_id: string;
    name: string;
    figure_id: string;
    fairplay: number;
    skill: number;
    votes: number;
    live: boolean;
    sport: string;
  }>`select id, venue_id, name, figure_id, fairplay, skill, votes, live, sport from npcs order by name`;
  const checkin = await sql<{ venue_id: string }>`select venue_id from checkins where user_id = ${userId}`;
  const posts = await sql<{
    id: number;
    author_name: string;
    body: string;
    code: string | null;
    kind: string;
    created_at: string;
    source: string;
    source_url: string | null;
    image_url: string | null;
    likes: number;
    liked: boolean;
  }>`
    select p.id, p.author_name, p.body, p.code, p.kind, p.created_at::text as created_at,
      p.source, p.source_url, p.image_url,
      (select count(*) from post_likes l where l.post_id = p.id) as likes,
      exists(select 1 from post_likes l where l.post_id = p.id and l.user_id = ${userId}) as liked
    from posts p
    order by p.id desc
    limit 40
  `;
  const comments = await sql<{ id: number; post_id: number; author_name: string; body: string }>`
    select c.id, c.post_id, c.author_name, c.body
    from post_comments c
    order by c.id asc
    limit 80
  `;
  const ready = await sql<{ user_id: string }>`select user_id from social_ready where user_id = ${userId}`;
  if (!ready[0]) {
    await sql`
      insert into follows (follower_id, following_id, follower_name, following_name) values
        ('npc:n1', ${userKey}, 'Lina Voss', ${displayName}),
        ('npc:n7', ${userKey}, 'Sara Vogel', ${displayName})
      on conflict (follower_id, following_id) do nothing
    `;
    await sql`insert into social_ready (user_id) values (${userId}) on conflict (user_id) do nothing`;
  }
  const mailed = await sql<{ user_id: string }>`select user_id from mail_ready where user_id = ${userId}`;
  if (!mailed[0]) {
    await sql`
      insert into messages (from_id, from_name, to_id, to_name, body) values
        ('npc:n1', 'Lina Voss', ${userKey}, ${displayName}, 'Bist du am Bolzplatz? Ich hab den Ball.'),
        ('npc:n7', 'Sara Vogel', ${userKey}, ${displayName}, 'Padelbox, zwei gegen zwei, wenn du magst.')
    `;
    await sql`insert into mail_ready (user_id) values (${userId}) on conflict (user_id) do nothing`;
  }
  const following = await sql<{ id: string; name: string }>`
    select following_id as id, following_name as name from follows where follower_id = ${userKey} order by following_name
  `;
  const followers = await sql<{ id: string; name: string }>`
    select follower_id as id, follower_name as name from follows where following_id = ${userKey} order by follower_name
  `;
  const closeFriends = await sql<{ id: string; name: string }>`
    select person_id as id, name from close_friends where user_id = ${userId} order by name
  `;
  const teamRows = await sql<{ id: number; name: string; owner_id: string; rating: number; logo: string; recruiting: boolean }>`
    select id, name, owner_id, rating, logo, recruiting from teams order by rating desc
  `;
  const members = await sql<{ team_id: number; name: string; person_key: string; role: string }>`
    select team_id, name, person_key, role from team_members order by name
  `;
  const plays = await sql<{ team_id: number; place: string; n: number }>`
    select team_id, place, count(*) as n from team_results where place <> '' group by team_id, place
  `;
  const results = await sql<{ team_id: number; sport: string; wins: number; losses: number }>`
    select team_id, sport,
      count(*) filter (where outcome = 'win' and mode = 'ranked') as wins,
      count(*) filter (where outcome = 'loss' and mode = 'ranked') as losses
    from team_results
    group by team_id, sport
  `;
  const board = await sql<{ player_key: string; player_name: string; format: string; rating: number }>`
    select player_key, player_name, format, rating from sport_ratings order by rating desc
  `;
  const scopes = await sql<{
    player_key: string;
    player_name: string;
    format: string;
    scope: string;
    scope_id: string;
    rating: number;
  }>`
    select player_key, player_name, format, scope, scope_id, rating from scoped_ratings order by rating desc
  `;
  const matches = await sql<{
    id: number;
    sport: string;
    format: string;
    mode: string;
    opponent_label: string;
    opponent_key: string | null;
    score: string;
    winner: string;
    aborted: boolean;
    vs_computer: boolean;
    status: string;
    created_at: string;
    rated: boolean;
    creator_id: string;
    referee_key: string | null;
    referee_name: string;
    host_ready: boolean;
    guest_ready: boolean;
    ref_ready: boolean;
    ref_ok: string;
    streaming: boolean;
    started_at: string | null;
  }>`
    select m.id, m.sport, m.format, m.mode, m.opponent_label, m.opponent_key, m.score, m.winner, m.aborted, m.vs_computer, m.status,
      m.created_at::text as created_at, m.creator_id, m.referee_key, m.referee_name, m.host_ready, m.guest_ready, m.ref_ready, m.ref_ok, m.streaming,
      m.started_at::text as started_at,
      exists(select 1 from ratings r where r.match_id = m.id and r.rater_id = ${userId}) as rated
    from matches m
    where m.creator_id = ${userId} or m.opponent_key = ${userKey} or m.referee_key = ${userKey}
    order by m.id desc
    limit 20
  `;
  const npcLive = npcs
    .filter((n) => n.live)
    .map((n) => ({ name: n.name, sport: n.sport }));
  const userLive = await sql<{ display_name: string; sport: string | null; filming: boolean }>`
    select p.display_name, l.sport, l.filming
    from live_flags l
    join profiles p on p.user_id = l.user_id
    where l.filming = true and l.user_id <> ${userId}
  `;
  const mineLive = await sql<{ filming: boolean; sport: string | null }>`select filming, sport from live_flags where user_id = ${userId}`;
  const received = await sql<{
    id: number;
    target_key: string;
    from_name: string;
    fairplay: number;
    skill: number;
    comment: string;
    sport: string | null;
    format: string | null;
    opponent: string | null;
    score: string | null;
  }>`
    select r.id, r.target_key, r.fairplay, r.skill, r.comment,
      coalesce(n.name, p.display_name, r.rater_id) as from_name,
      m.sport, m.format, m.opponent_label as opponent, m.score
    from ratings r
    left join npcs n on r.rater_id = 'npc:' || n.id
    left join profiles p on r.rater_id = 'user:' || p.user_id
    left join matches m on m.id = r.match_id
    order by r.id desc
  `;
  const votes = received.filter((v) => v.target_key === userKey);
  const unreadRows = await sql<{ n: number }>`
    select count(*) as n from messages m
    where m.to_id = ${userKey}
      and m.id > coalesce((select r.last_id from thread_reads r where r.user_id = ${userId} and r.peer_id = m.from_id), 0)
  `;
  const teams: Team[] = teamRows.map((t) => ({
    id: num(t.id),
    name: t.name,
    ownerId: t.owner_id,
    rating: num(t.rating),
    logo: t.logo || "",
    recruiting: Boolean(t.recruiting),
    members: members
      .filter((m) => num(m.team_id) === num(t.id))
      .map((m) => ({
        name: m.name,
        personKey: m.person_key || `name:${m.name}`,
        role: m.role === "captain" ? "captain" : "member",
      })),
    plays: plays
      .filter((p) => num(p.team_id) === num(t.id))
      .map((p) => ({ place: p.place, count: num(p.n) })),
    results: results
      .filter((r) => num(r.team_id) === num(t.id))
      .map((r) => ({ sport: r.sport, wins: num(r.wins), losses: num(r.losses) })),
    mine: t.owner_id === userId,
  }));
  return {
    profile: {
      userId: profile.user_id,
      displayName: profile.display_name,
      figureId: profile.figure_id,
      fairplay: num(profile.fairplay),
      skill: num(profile.skill),
      votes: num(profile.votes),
    },
    venues: venues.map(
      (v): Venue => ({
        id: v.id,
        name: v.name,
        sports: v.sports,
        lat: num(v.lat),
        lng: num(v.lng),
        radiusM: num(v.radius_m),
        city: v.city,
      }),
    ),
    npcs: npcs.map(
      (n): Npc => ({
        id: n.id,
        venueId: n.venue_id,
        name: n.name,
        figureId: n.figure_id,
        fairplay: num(n.fairplay),
        skill: num(n.skill),
        votes: num(n.votes),
        live: Boolean(n.live),
        sport: n.sport,
      }),
    ),
    checkinVenueId: checkin[0]?.venue_id ?? null,
    posts: posts.map(
      (p): Post => ({
        id: num(p.id),
        authorName: p.author_name,
        body: p.body,
        code: p.code,
        kind: p.kind,
        createdAt: p.created_at,
        source: p.source,
        sourceUrl: p.source_url,
        imageUrl: p.image_url,
        likes: num(p.likes),
        liked: Boolean(p.liked),
      }),
    ),
    comments: comments.map(
      (c): Comment => ({
        id: num(c.id),
        postId: num(c.post_id),
        authorName: c.author_name,
        body: c.body,
      }),
    ),
    following: following.map((p): Person => ({ id: p.id, name: p.name })),
    followers: followers.map((p): Person => ({ id: p.id, name: p.name })),
    closeFriends: closeFriends.map((p): Person => ({ id: p.id, name: p.name })),
    teams,
    board: board.map((r) => ({
      playerKey: r.player_key,
      playerName: r.player_name,
      format: r.format,
      rating: num(r.rating),
    })),
    scopes: scopes
      .filter((r): r is typeof r & { scope: "city" | "court" } => r.scope === "city" || r.scope === "court")
      .map(
        (r): ScopeRow => ({
          playerKey: r.player_key,
          playerName: r.player_name,
          format: r.format,
          scope: r.scope,
          scopeId: r.scope_id,
          rating: num(r.rating),
        }),
      ),
    matches: matches.map((m) => ({
      id: num(m.id),
      sport: m.sport,
      format: m.format,
      mode: m.mode,
      opponentLabel: m.opponent_label,
      opponentKey: m.opponent_key,
      score: m.score,
      winner: m.winner,
      aborted: Boolean(m.aborted),
      vsComputer: Boolean(m.vs_computer),
      status: m.status,
      host: m.creator_id === userId,
      refereeKey: m.referee_key,
      refereeName: m.referee_name,
      hostReady: Boolean(m.host_ready),
      guestReady: Boolean(m.guest_ready),
      refReady: Boolean(m.ref_ready),
      refOk: m.ref_ok ?? "",
      streaming: Boolean(m.streaming),
      startedAt: m.started_at,
      rated: Boolean(m.rated),
      createdAt: m.created_at,
    })),
    live: [
      ...(mineLive[0]?.filming ? [{ name: profile.display_name, sport: mineLive[0].sport ?? "" }] : []),
      ...npcLive,
      ...userLive.map((u) => ({ name: u.display_name, sport: u.sport ?? "" })),
    ],
    filming: Boolean(mineLive[0]?.filming),
    unread: num(unreadRows[0]?.n),
    votes: votes.map((v) => ({
      id: num(v.id),
      targetKey: v.target_key,
      fromName: v.from_name,
      fairplay: num(v.fairplay),
      skill: num(v.skill),
      comment: v.comment,
      sport: v.sport ?? "",
      format: v.format ?? "",
      opponent: v.opponent ?? "",
      score: v.score ?? "",
    })),
    received: received.map((v) => ({
      id: num(v.id),
      targetKey: v.target_key,
      fromName: v.from_name,
      fairplay: num(v.fairplay),
      skill: num(v.skill),
      comment: v.comment,
      sport: v.sport ?? "",
      format: v.format ?? "",
      opponent: v.opponent ?? "",
      score: v.score ?? "",
    })),
  };
}

export const getBootstrap = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((name: string) => (typeof name === "string" ? name.trim().slice(0, 40) : ""))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const existing = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    const display = existing[0]?.display_name || data || "Spieler";
    return load(context.userId, display);
  });

export const setDisplayName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((name: string) => (typeof name === "string" ? name.trim().slice(0, 32) : ""))
  .handler(async ({ context, data }) => {
    if (!data) return false;
    const sql = await getSql();
    await sql`update profiles set display_name = ${data} where user_id = ${context.userId}`;
    return true;
  });

export const setFigure = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => (typeof id === "string" ? id : "nova"))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const allowed = ["nova", "kian", "mira", "rem"];
    const figure = allowed.includes(data) ? data : "nova";
    await sql`update profiles set figure_id = ${figure} where user_id = ${context.userId}`;
    return true;
  });

export const setCheckin = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((venueId: string | null) => (typeof venueId === "string" ? venueId : null))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    if (!data) {
      await sql`delete from checkins where user_id = ${context.userId}`;
      return true;
    }
    const venues = await sql<{ id: string }>`select id from venues where id = ${data}`;
    if (!venues[0]) return false;
    await sql`
      insert into checkins (user_id, venue_id) values (${context.userId}, ${data})
      on conflict (user_id) do update set venue_id = ${data}, at = now()
    `;
    return true;
  });

async function postMail(
  sql: Awaited<ReturnType<typeof getSql>>,
  fromId: string,
  fromName: string,
  toId: string,
  toName: string,
  body: string,
) {
  await sql`
    insert into messages (from_id, from_name, to_id, to_name, body)
    values (${fromId}, ${fromName}, ${toId}, ${toName}, ${body})
  `;
}

async function writeRank(
  sql: Awaited<ReturnType<typeof getSql>>,
  args: { meKey: string; meName: string; oppKey: string; opponent: string; format: string; place: string; winner: "me" | "opponent" | "draw" },
) {
  const { meKey, meName, oppKey, opponent, format, place, winner } = args;
  const myScore = winner === "me" ? 1 : winner === "draw" ? 0.5 : 0;
  const venue = place
    ? (await sql<{ id: string; city: string }>`select id, city from venues where id = ${place}`)[0]
    : undefined;
  const boards: { scope: "global" | "city" | "court"; id: string }[] = [{ scope: "global", id: "" }];
  if (venue) boards.push({ scope: "court", id: venue.id }, { scope: "city", id: venue.city });
  let delta = 0;
  for (const board of boards) {
    const mine =
      board.scope === "global"
        ? await sql<{ rating: number }>`select rating from sport_ratings where player_key = ${meKey} and format = ${format}`
        : await sql<{ rating: number }>`
            select rating from scoped_ratings
            where player_key = ${meKey} and format = ${format} and scope = ${board.scope} and scope_id = ${board.id}
          `;
    const theirs =
      board.scope === "global"
        ? await sql<{ rating: number }>`select rating from sport_ratings where player_key = ${oppKey} and format = ${format}`
        : await sql<{ rating: number }>`
            select rating from scoped_ratings
            where player_key = ${oppKey} and format = ${format} and scope = ${board.scope} and scope_id = ${board.id}
          `;
    const played = await sql<{ n: number }>`
      select count(*) as n from matches
      where mode = 'ranked' and status = 'closed' and aborted = false and vs_computer = false
        and format = ${format} and (creator_id = ${meKey.replace(/^user:/, "")} or opponent_key = ${meKey})
    `;
    const ra = mine[0] ? num(mine[0].rating) : 1000;
    const rb = theirs[0] ? num(theirs[0].rating) : 1000;
    const nextA = elo(ra, rb, myScore, num(played[0]?.n ?? 0));
    const nextB = elo(rb, ra, 1 - myScore, num(played[0]?.n ?? 0));
    if (board.scope === "global") delta = nextA - ra;
    if (board.scope === "global") {
      await sql`
        insert into sport_ratings (player_key, player_name, format, rating) values (${meKey}, ${meName}, ${format}, ${nextA})
        on conflict (player_key, format) do update set rating = ${nextA}, player_name = ${meName}
      `;
      await sql`
        insert into sport_ratings (player_key, player_name, format, rating) values (${oppKey}, ${opponent}, ${format}, ${nextB})
        on conflict (player_key, format) do update set rating = ${nextB}, player_name = ${opponent}
      `;
    } else {
      await sql`
        insert into scoped_ratings (player_key, player_name, format, scope, scope_id, rating)
        values (${meKey}, ${meName}, ${format}, ${board.scope}, ${board.id}, ${nextA})
        on conflict (player_key, format, scope, scope_id) do update set rating = ${nextA}, player_name = ${meName}
      `;
      await sql`
        insert into scoped_ratings (player_key, player_name, format, scope, scope_id, rating)
        values (${oppKey}, ${opponent}, ${format}, ${board.scope}, ${board.id}, ${nextB})
        on conflict (player_key, format, scope, scope_id) do update set rating = ${nextB}, player_name = ${opponent}
      `;
    }
  }
  return delta;
}

export const saveMatch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: MatchInput) => input)
  .handler(async ({ context, data }) => {
    const sport = String(data.sport ?? "").slice(0, 40);
    const format = String(data.format ?? "").slice(0, 40);
    const mode = data.mode === "ranked" ? "ranked" : "casual";
    const opponent = String(data.opponentLabel ?? "").trim().slice(0, 40);
    if (!sport || !format || !opponent) throw new Error("Unvollständig");
    const rankedOk = mode === "casual" || data.confirmed || data.vsComputer === false && data.aborted;
    const applyRank = mode === "ranked" && !data.aborted && !data.vsComputer && data.confirmed && (data.winner === "me" || data.winner === "opponent");
    const status = data.aborted ? "aborted" : applyRank || mode === "casual" || data.confirmed ? "closed" : "pending";
    const sql = await getSql();
    const rows = await sql<{ id: number }>`
      insert into matches (
        creator_id, sport, format, mode, place, opponent_label, opponent_key, partner_label,
        score, winner, aborted, vs_computer, status
      ) values (
        ${context.userId}, ${sport}, ${format}, ${mode}, ${String(data.place ?? "").slice(0, 80)},
        ${opponent}, ${data.opponentKey}, ${data.partnerLabel}, ${String(data.score ?? "").slice(0, 80)},
        ${data.aborted ? "" : data.winner}, ${Boolean(data.aborted)}, ${Boolean(data.vsComputer)}, ${status}
      ) returning id
    `;
    if (applyRank && rankedOk && (data.winner === "me" || data.winner === "opponent")) {
      const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
      await writeRank(sql, {
        meKey: `user:${context.userId}`,
        meName: me[0]?.display_name ?? "Spieler",
        oppKey: data.opponentKey || `name:${opponent}`,
        opponent,
        format,
        place: String(data.place ?? "").slice(0, 80),
        winner: data.winner,
      });
    }
    return num(rows[0].id);
  });

export const setLobbySetup = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: number; sport: string; format: string; mode: "ranked" | "casual" }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const row = await loadLobby(sql, data.matchId);
    if (!row || row.creator_id !== context.userId || (row.status !== "invited" && row.status !== "lobby")) return false;
    const sport = String(data.sport ?? "").slice(0, 40);
    const format = String(data.format ?? "").slice(0, 40);
    const mode = data.mode === "ranked" ? "ranked" : "casual";
    if (!sport || !format) return false;
    await sql`update matches set sport = ${sport}, format = ${format}, mode = ${mode} where id = ${row.id}`;
    return true;
  });

export const inviteMatch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { sport: string; format: string; mode: "ranked" | "casual"; place: string; opponentLabel: string; opponentKey: string; partnerLabel: string | null }) => input)
  .handler(async ({ context, data }) => {
    const sport = String(data.sport ?? "offen").slice(0, 40) || "offen";
    const format = String(data.format ?? "offen").slice(0, 40) || "offen";
    const mode = data.mode === "ranked" ? "ranked" : "casual";
    const opponent = String(data.opponentLabel ?? "").trim().slice(0, 40);
    const opponentKey = String(data.opponentKey ?? "").trim().slice(0, 80);
    const meKey = `user:${context.userId}`;
    if (!opponent || !opponentKey || opponentKey === meKey) return 0;
    const sql = await getSql();
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    const meName = me[0]?.display_name ?? "Spieler";
    const place = String(data.place ?? "").slice(0, 80);
    const venue = place ? (await sql<{ name: string }>`select name from venues where id = ${place}`)[0] : undefined;
    const rows = await sql<{ id: number }>`
      insert into matches (
        creator_id, sport, format, mode, place, opponent_label, opponent_key, partner_label,
        score, winner, aborted, vs_computer, status
      ) values (
        ${context.userId}, ${sport}, ${format}, ${mode}, ${place},
        ${opponent}, ${opponentKey}, ${data.partnerLabel}, '', '', false, false, 'invited'
      ) returning id
    `;
    const id = num(rows[0].id);
    await postMail(
      sql,
      meKey,
      meName,
      opponentKey,
      opponent,
      `[[invite:${id}]] Einladung. ${venue?.name ?? "Unterwegs"}.`,
    );
    return id;
  });

async function loadLobby(sql: Awaited<ReturnType<typeof getSql>>, id: number) {
  await ensureRef(sql);
  const rows = await sql<{
    id: number;
    creator_id: string;
    sport: string;
    format: string;
    mode: string;
    place: string;
    opponent_label: string;
    opponent_key: string | null;
    status: string;
    winner: string;
    score: string;
    referee_key: string | null;
    referee_name: string;
    host_ready: boolean;
    guest_ready: boolean;
    ref_ready: boolean;
    ref_ok: string;
  }>`
    select id, creator_id, sport, format, mode, place, opponent_label, opponent_key, status, winner, score,
      referee_key, referee_name, host_ready, guest_ready, ref_ready, ref_ok
    from matches where id = ${id}
  `;
  return rows[0];
}

function mayAnswer(row: { creator_id: string; opponent_key: string | null }, userId: string) {
  const meKey = `user:${userId}`;
  if (row.opponent_key === meKey) return true;
  return Boolean(row.opponent_key?.startsWith("npc:") && row.creator_id === userId);
}

export const acceptInvite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((matchId: number) => (typeof matchId === "number" ? matchId : 0))
  .handler(async ({ context, data }) => {
    if (!data) return false;
    const sql = await getSql();
    const row = await loadLobby(sql, data);
    if (!row || row.status !== "invited" || !row.opponent_key || !mayAnswer(row, context.userId)) return false;
    await sql`update matches set status = 'lobby', streaming = true where id = ${row.id}`;
    const host = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${row.creator_id}`;
    await postMail(
      sql,
      row.opponent_key,
      row.opponent_label,
      `user:${row.creator_id}`,
      host[0]?.display_name ?? "Gastgeber",
      `[[lobby:${row.id}]] Angenommen. Der Warteraum ist offen, Live läuft.`,
    );
    return true;
  });

function canSide(
  row: { creator_id: string; opponent_key: string | null; referee_key: string | null },
  userId: string,
  who: "host" | "guest" | "ref",
) {
  const me = `user:${userId}`;
  if (who === "host") return row.creator_id === userId;
  if (who === "guest") return row.opponent_key === me || Boolean(row.opponent_key?.startsWith("npc:") && row.creator_id === userId);
  return row.referee_key === me || Boolean(row.referee_key?.startsWith("npc:") && row.creator_id === userId);
}

export const setReady = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: number; who: "host" | "guest" | "ref" }) => input)
  .handler(async ({ context, data }) => {
    const who = data.who === "guest" || data.who === "ref" ? data.who : "host";
    const sql = await getSql();
    const row = await loadLobby(sql, data.matchId);
    if (!row || row.status !== "lobby" || !canSide(row, context.userId, who)) return false;
    if (who === "host") await sql`update matches set host_ready = true where id = ${row.id}`;
    if (who === "guest") await sql`update matches set guest_ready = true where id = ${row.id}`;
    if (who === "ref") await sql`update matches set ref_ready = true where id = ${row.id}`;
    return true;
  });

export const inviteReferee = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: number; key: string; name: string }) => input)
  .handler(async ({ context, data }) => {
    const key = String(data.key ?? "").trim().slice(0, 80);
    const name = String(data.name ?? "").trim().slice(0, 40);
    if (!key || !name) return false;
    const sql = await getSql();
    const row = await loadLobby(sql, data.matchId);
    if (!row || row.status !== "lobby" || row.creator_id !== context.userId || row.referee_key) return false;
    if (key === `user:${context.userId}` || key === row.opponent_key) return false;
    const ready = key.startsWith("npc:");
    await sql`update matches set referee_key = ${key}, referee_name = ${name}, ref_ready = ${ready}, ref_ok = '' where id = ${row.id}`;
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    await postMail(
      sql,
      `user:${context.userId}`,
      me[0]?.display_name ?? "Gastgeber",
      key,
      name,
      `[[ref:${row.id}]] Schiedsrichter bei ${sportLabel(row.sport)}. Annehmen öffnet den Warteraum.`,
    );
    return true;
  });

export const acceptReferee = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((matchId: number) => (typeof matchId === "number" ? matchId : 0))
  .handler(async ({ context, data }) => {
    if (!data) return false;
    const sql = await getSql();
    const row = await loadLobby(sql, data);
    if (!row || row.status !== "lobby" || !row.referee_key || !canSide(row, context.userId, "ref")) return false;
    const host = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${row.creator_id}`;
    await postMail(
      sql,
      row.referee_key,
      row.referee_name,
      `user:${row.creator_id}`,
      host[0]?.display_name ?? "Gastgeber",
      `[[lobby:${row.id}]] Schiedsrichter ist im Warteraum.`,
    );
    return true;
  });

export const acceptRefPlayer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((matchId: number) => (typeof matchId === "number" ? matchId : 0))
  .handler(async ({ context, data }) => {
    if (!data) return false;
    const sql = await getSql();
    const row = await loadLobby(sql, data);
    if (!row || row.status !== "lobby" || !row.referee_key) return false;
    const me = `user:${context.userId}`;
    const player = me === `user:${row.creator_id}` || me === row.opponent_key;
    if (!player) return false;
    const ok = new Set((row.ref_ok ?? "").split(",").filter(Boolean));
    ok.add(me);
    await sql`update matches set ref_ok = ${[...ok].join(",")} where id = ${data}`;
    return true;
  });

export const createPoll = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: number; question: string }) => input)
  .handler(async ({ context, data }) => {
    const question = String(data.question ?? "").trim().slice(0, 80);
    if (!data.matchId || !question) return 0;
    const sql = await getSql();
    const row = await loadLobby(sql, data.matchId);
    if (!row || row.status !== "live") return 0;
    const me = `user:${context.userId}`;
    if (me !== `user:${row.creator_id}` && me !== row.opponent_key) return 0;
    const profile = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    const name = profile[0]?.display_name ?? "Spieler";
    const created = await sql<{ id: number }>`
      insert into polls (match_id, author_key, author_name, question)
      values (${data.matchId}, ${me}, ${name}, ${question}) returning id
    `;
    const id = num(created[0].id);
    return id;
  });

export const votePoll = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { pollId: number; choice: string }) => input)
  .handler(async ({ context, data }) => {
    const choice = String(data.choice ?? "").trim().slice(0, 40);
    if (!data.pollId || !choice) return false;
    const sql = await getSql();
    await sql`
      insert into poll_votes (poll_id, voter_key, choice) values (${data.pollId}, ${`user:${context.userId}`}, ${choice})
      on conflict (poll_id, voter_key) do update set choice = ${choice}
    `;
    return true;
  });

export const listPolls = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((matchId: number) => (typeof matchId === "number" ? matchId : 0))
  .handler(async ({ data }) => {
    if (!data) return [];
    const sql = await getSql();
    await ensureRef(sql);
    const rows = await sql<{ id: number; question: string; author_name: string; choice: string | null; n: number }>`
      select p.id, p.question, p.author_name, v.choice, count(v.voter_key)::int as n
      from polls p
      left join poll_votes v on v.poll_id = p.id
      where p.match_id = ${data}
      group by p.id, p.question, p.author_name, v.choice
      order by p.id desc
    `;
    const grouped = new Map<number, { id: number; question: string; author: string; votes: { choice: string; n: number }[] }>();
    for (const row of rows) {
      const item = grouped.get(row.id) ?? { id: num(row.id), question: row.question, author: row.author_name, votes: [] };
      if (row.choice) item.votes.push({ choice: row.choice, n: num(row.n) });
      grouped.set(row.id, item);
    }
    return [...grouped.values()];
  });

export const startGame = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((matchId: number) => (typeof matchId === "number" ? matchId : 0))
  .handler(async ({ context, data }) => {
    if (!data) return false;
    const sql = await getSql();
    const row = await loadLobby(sql, data);
    if (!row || row.status !== "lobby" || row.creator_id !== context.userId) return false;
    if (!row.host_ready || !row.guest_ready) return false;
    if (row.referee_key && !row.ref_ready) return false;
    if (row.referee_key) {
      const ok = new Set((row.ref_ok ?? "").split(",").filter(Boolean));
      const needed = [`user:${row.creator_id}`];
      if (row.opponent_key?.startsWith("user:")) needed.push(row.opponent_key);
      if (needed.some((key) => !ok.has(key))) return false;
    }
    await sql`update matches set status = 'live', started_at = now() where id = ${row.id}`;
    return true;
  });

export const submitResult = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: number; score: string; winner: "me" | "opponent" }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const row = await loadLobby(sql, data.matchId);
    if (!row || row.status !== "live" || row.creator_id !== context.userId || !row.opponent_key) return false;
    const score = String(data.score ?? "").trim().slice(0, 80);
    const winner = data.winner === "opponent" ? "opponent" : "me";
    if (!score) return false;
    await sql`update matches set score = ${score}, winner = ${winner}, status = 'result' where id = ${row.id}`;
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    const line = winner === "me" ? "Ich habe gewonnen." : "Du hast gewonnen.";
    await postMail(
      sql,
      `user:${context.userId}`,
      me[0]?.display_name ?? "Gastgeber",
      row.opponent_key,
      row.opponent_label,
      `[[result:${row.id}]] Ergebnis ${score}. ${line} Bitte bestätigen.`,
    );
    return true;
  });

export const confirmResult = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((matchId: number) => (typeof matchId === "number" ? matchId : 0))
  .handler(async ({ context, data }) => {
    if (!data) return "";
    const sql = await getSql();
    const row = await loadLobby(sql, data);
    if (!row || (row.status !== "result" && row.status !== "counter") || !row.opponent_key) return "";
    const guestConfirms = row.status === "result" && mayAnswer(row, context.userId);
    const hostConfirms = row.status === "counter" && row.creator_id === context.userId;
    if (!guestConfirms && !hostConfirms) return "";
    if (row.winner !== "me" && row.winner !== "opponent") return "";
    await sql`update matches set status = 'closed' where id = ${row.id}`;
    if (row.mode === "ranked") {
      const host = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${row.creator_id}`;
      const delta = await writeRank(sql, {
        meKey: `user:${row.creator_id}`,
        meName: host[0]?.display_name ?? "Gastgeber",
        oppKey: row.opponent_key,
        opponent: row.opponent_label,
        format: row.format,
        place: row.place,
        winner: row.winner === "opponent" ? "opponent" : "me",
      });
      const sign = delta > 0 ? `+${delta}` : String(delta);
      await postMail(
        sql,
        row.opponent_key,
        row.opponent_label,
        `user:${row.creator_id}`,
        host[0]?.display_name ?? "Gastgeber",
        `[[valid:${row.id}]] Bestätigt. Elo ${sign} in ${row.format}.`,
      );
      return row.opponent_label;
    }
    const host = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${row.creator_id}`;
    await postMail(
      sql,
      row.opponent_key,
      row.opponent_label,
      `user:${row.creator_id}`,
      host[0]?.display_name ?? "Gastgeber",
      `[[valid:${row.id}]] Bestätigt. Das Ergebnis gilt.`,
    );
    return row.opponent_label;
  });

export const rejectResult = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((matchId: number) => (typeof matchId === "number" ? matchId : 0))
  .handler(async ({ context, data }) => {
    if (!data) return "";
    const sql = await getSql();
    const row = await loadLobby(sql, data);
    if (!row || !row.opponent_key) return "";
    const host = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${row.creator_id}`;
    if (row.status === "result" && mayAnswer(row, context.userId)) {
      await sql`update matches set status = 'correct' where id = ${row.id}`;
      await postMail(
        sql,
        row.opponent_key,
        row.opponent_label,
        `user:${row.creator_id}`,
        host[0]?.display_name ?? "Gastgeber",
        `[[valid:${row.id}]] Abgelehnt. Korrektur folgt.`,
      );
      return "correct";
    }
    if (row.status === "counter" && row.creator_id === context.userId) {
      await sql`update matches set status = 'void', score = 'Nichtig', winner = '' where id = ${row.id}`;
      await postMail(
        sql,
        `user:${row.creator_id}`,
        host[0]?.display_name ?? "Gastgeber",
        row.opponent_key,
        row.opponent_label,
        `[[valid:${row.id}]] Abgelehnt. Das Ergebnis ist nichtig.`,
      );
      return row.opponent_label;
    }
    return "";
  });

export const counterResult = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: number; score: string; winner: "me" | "opponent" }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const row = await loadLobby(sql, data.matchId);
    if (!row || row.status !== "correct" || !row.opponent_key || !mayAnswer(row, context.userId)) return false;
    const score = String(data.score ?? "").trim().slice(0, 80);
    if (!score) return false;
    const winner = data.winner === "me" ? "opponent" : "me";
    await sql`update matches set score = ${score}, winner = ${winner}, status = 'counter' where id = ${row.id}`;
    const host = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${row.creator_id}`;
    await postMail(
      sql,
      row.opponent_key,
      row.opponent_label,
      `user:${row.creator_id}`,
      host[0]?.display_name ?? "Gastgeber",
      `[[counter:${row.id}]] Korrektur ${score}. Bitte bestätigen.`,
    );
    return true;
  });

export const abortLobby = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((matchId: number) => (typeof matchId === "number" ? matchId : 0))
  .handler(async ({ context, data }) => {
    if (!data) return "";
    const sql = await getSql();
    const row = await loadLobby(sql, data);
    if (!row || (row.status !== "lobby" && row.status !== "live") || row.creator_id !== context.userId || !row.opponent_key) return "";
    await sql`update matches set status = 'aborted', aborted = true, score = 'Abbruch', winner = '' where id = ${row.id}`;
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    await postMail(
      sql,
      `user:${context.userId}`,
      me[0]?.display_name ?? "Gastgeber",
      row.opponent_key,
      row.opponent_label,
      `[[valid:${row.id}]] Spiel abgebrochen.`,
    );
    return row.opponent_label;
  });

export const saveRating = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: number; fairplay: number; skill: number; comment: string }) => input)
  .handler(async ({ context, data }) => {
    const comment = String(data.comment ?? "").trim().slice(0, 280);
    if (!comment) throw new Error("Kommentar fehlt");
    const fairplay = Math.max(0, Math.min(100, Math.round(num(data.fairplay))));
    const skill = Math.max(0, Math.min(100, Math.round(num(data.skill))));
    const sql = await getSql();
    const match = await sql<{ id: number; opponent_key: string | null; opponent_label: string; vs_computer: boolean }>`
      select id, opponent_key, opponent_label, vs_computer from matches
      where id = ${data.matchId} and creator_id = ${context.userId}
    `;
    const row = match[0];
    if (!row || row.vs_computer) throw new Error("Nichts zu bewerten");
    const already = await sql<{ id: number }>`select id from ratings where match_id = ${row.id} and rater_id = ${context.userId}`;
    if (already[0]) return true;
    const targetKey = row.opponent_key || `name:${row.opponent_label}`;
    await sql`
      insert into ratings (match_id, rater_id, target_key, target_label, fairplay, skill, comment)
      values (${row.id}, ${context.userId}, ${targetKey}, ${row.opponent_label}, ${fairplay}, ${skill}, ${comment})
    `;
    if (targetKey.startsWith("npc:")) {
      const npcId = targetKey.slice(4);
      const npc = await sql<{ fairplay: number; skill: number; votes: number }>`
        select fairplay, skill, votes from npcs where id = ${npcId}
      `;
      if (npc[0]) {
        const votes = num(npc[0].votes);
        const nextVotes = votes + 1;
        const nextF = Math.round((num(npc[0].fairplay) * votes + fairplay) / nextVotes);
        const nextS = Math.round((num(npc[0].skill) * votes + skill) / nextVotes);
        await sql`update npcs set fairplay = ${nextF}, skill = ${nextS}, votes = ${nextVotes} where id = ${npcId}`;
      }
    } else if (targetKey.startsWith("user:")) {
      const uid = targetKey.slice(5);
      const person = await sql<{ fairplay: number; skill: number; votes: number }>`
        select fairplay, skill, votes from profiles where user_id = ${uid}
      `;
      if (person[0]) {
        const votes = num(person[0].votes);
        const nextVotes = votes + 1;
        const nextF = Math.round((num(person[0].fairplay) * votes + fairplay) / nextVotes);
        const nextS = Math.round((num(person[0].skill) * votes + skill) / nextVotes);
        await sql`update profiles set fairplay = ${nextF}, skill = ${nextS}, votes = ${nextVotes} where user_id = ${uid}`;
      }
    }
    return true;
  });

export const setFollow = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; name: string; on: boolean }) => input)
  .handler(async ({ context, data }) => {
    const id = String(data.id ?? "").trim().slice(0, 80);
    const name = String(data.name ?? "").trim().slice(0, 40);
    if (!id || !name || (!id.startsWith("npc:") && !id.startsWith("name:") && !id.startsWith("user:"))) return false;
    if (id === `user:${context.userId}`) return false;
    const sql = await getSql();
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    const userKey = `user:${context.userId}`;
    if (data.on) {
      await sql`
        insert into follows (follower_id, following_id, follower_name, following_name)
        values (${userKey}, ${id}, ${me[0]?.display_name ?? "Spieler"}, ${name})
        on conflict (follower_id, following_id) do update set following_name = ${name}
      `;
    } else {
      await sql`delete from follows where follower_id = ${userKey} and following_id = ${id}`;
      await sql`delete from close_friends where user_id = ${context.userId} and person_id = ${id}`;
    }
    return true;
  });

export const setClose = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; name: string; on: boolean }) => input)
  .handler(async ({ context, data }) => {
    const id = String(data.id ?? "").trim().slice(0, 80);
    const name = String(data.name ?? "").trim().slice(0, 40);
    if (!id || !name) return false;
    const sql = await getSql();
    const userKey = `user:${context.userId}`;
    if (data.on) {
      const row = await sql<{ following_id: string }>`
        select following_id from follows where follower_id = ${userKey} and following_id = ${id}
      `;
      if (!row[0]) return false;
      await sql`
        insert into close_friends (user_id, person_id, name)
        values (${context.userId}, ${id}, ${name})
        on conflict (user_id, person_id) do update set name = ${name}
      `;
    } else {
      await sql`delete from close_friends where user_id = ${context.userId} and person_id = ${id}`;
    }
    return true;
  });

export const dropFollower = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((id: string) => (typeof id === "string" ? id.trim().slice(0, 80) : ""))
  .handler(async ({ context, data }) => {
    if (!data) return false;
    const sql = await getSql();
    await sql`delete from follows where follower_id = ${data} and following_id = ${"user:" + context.userId}`;
    return true;
  });

export const createPost = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { body: string; code: string; kind: string; imageUrl?: string }) => input)
  .handler(async ({ context, data }) => {
    const body = String(data.body ?? "").trim().slice(0, 280);
    if (!body) return false;
    const code = String(data.code ?? "").trim().slice(0, 24);
    const kind = data.kind === "story" ? "story" : "post";
    const image = httpsUrl(data.imageUrl);
    const sql = await getSql();
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    await sql`
      insert into posts (user_id, author_name, body, code, kind, image_url)
      values (${context.userId}, ${me[0]?.display_name ?? "Spieler"}, ${body}, ${code || null}, ${kind}, ${image})
    `;
    return true;
  });

const LINK_HOSTS = new Set(["instagram.com", "www.instagram.com", "x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"]);

function httpsUrl(value: unknown) {
  const raw = String(value ?? "").trim().slice(0, 400);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function linkSource(hostname: string) {
  const host = hostname.toLowerCase();
  if (host === "instagram.com" || host === "www.instagram.com") return "instagram";
  if (host === "x.com" || host === "www.x.com" || host === "twitter.com" || host === "www.twitter.com" || host === "mobile.twitter.com") return "x";
  return null;
}

function meta(html: string, key: string) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
    "i",
  );
  const hit = html.match(re);
  const raw = hit?.[1] || hit?.[2] || "";
  return raw
    .replace(/&/g, "&")
    .replace(/"/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .trim();
}

export const importLink = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((url: string) => (typeof url === "string" ? url.trim().slice(0, 400) : ""))
  .handler(async ({ context, data }) => {
    let parsed: URL;
    try {
      parsed = new URL(data);
    } catch {
      return { ok: false as const, error: "Das ist kein Link." };
    }
    const source = linkSource(parsed.hostname);
    if (parsed.protocol !== "https:" || !source || !LINK_HOSTS.has(parsed.hostname.toLowerCase())) {
      return { ok: false as const, error: "Nur Links von Instagram oder X." };
    }
    let body = source === "instagram" ? "Post von Instagram" : "Post von X";
    let image: string | null = null;
    try {
      const res = await fetch(parsed.toString(), {
        redirect: "follow",
        headers: { accept: "text/html", "user-agent": "Mozilla/5.0 (compatible; JoBo/1.0)" },
        signal: AbortSignal.timeout(8000),
      });
      const landed = new URL(res.url);
      if (!linkSource(landed.hostname)) throw new Error("weggeleitet");
      const html = (await res.text()).slice(0, 400000);
      const text = meta(html, "og:description") || meta(html, "og:title");
      if (text) body = text.slice(0, 280);
      image = httpsUrl(meta(html, "og:image"));
    } catch {
      body = source === "instagram" ? "Post von Instagram. Vorschau nicht geladen." : "Post von X. Vorschau nicht geladen.";
    }
    const sql = await getSql();
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    await sql`
      insert into posts (user_id, author_name, body, kind, source, source_url, image_url)
      values (${context.userId}, ${me[0]?.display_name ?? "Spieler"}, ${body}, 'post', ${source}, ${parsed.toString()}, ${image})
    `;
    return { ok: true as const, error: "" };
  });

export const toggleLike = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((postId: number) => (typeof postId === "number" ? postId : 0))
  .handler(async ({ context, data }) => {
    if (!data) return false;
    const sql = await getSql();
    const existing = await sql<{ post_id: number }>`
      select post_id from post_likes where post_id = ${data} and user_id = ${context.userId}
    `;
    if (existing[0]) {
      await sql`delete from post_likes where post_id = ${data} and user_id = ${context.userId}`;
    } else {
      await sql`insert into post_likes (post_id, user_id) values (${data}, ${context.userId})`;
    }
    return true;
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { postId: number; body: string }) => input)
  .handler(async ({ context, data }) => {
    const body = String(data.body ?? "").trim().slice(0, 180);
    if (!body || typeof data.postId !== "number") return false;
    const sql = await getSql();
    const post = await sql<{ id: number }>`select id from posts where id = ${data.postId}`;
    if (!post[0]) return false;
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    await sql`
      insert into post_comments (post_id, user_id, author_name, body)
      values (${data.postId}, ${context.userId}, ${me[0]?.display_name ?? "Spieler"}, ${body})
    `;
    return true;
  });

export const setLive = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { filming: boolean; sport: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await sql`
      insert into live_flags (user_id, filming, sport) values (${context.userId}, ${Boolean(data.filming)}, ${String(data.sport ?? "").slice(0, 40)})
      on conflict (user_id) do update set filming = ${Boolean(data.filming)}, sport = ${String(data.sport ?? "").slice(0, 40)}
    `;
    return true;
  });

export const createTeam = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((name: string) => (typeof name === "string" ? name.trim().slice(0, 32) : ""))
  .handler(async ({ context, data }) => {
    if (!data) return false;
    const sql = await getSql();
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    const rows = await sql<{ id: number }>`
      insert into teams (name, owner_id, rating) values (${data}, ${context.userId}, 1000) returning id
    `;
    await sql`
      insert into team_members (team_id, name, person_key, role)
      values (${rows[0].id}, ${me[0]?.display_name ?? "Du"}, ${`user:${context.userId}`}, 'captain')
    `;
    return true;
  });

export const addTeammate = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { teamId: number; name: string }) => input)
  .handler(async ({ context, data }) => {
    const name = String(data.name ?? "").trim().slice(0, 40);
    if (!name) return false;
    const sql = await getSql();
    const team = await sql<{ id: number }>`select id from teams where id = ${data.teamId} and owner_id = ${context.userId}`;
    if (!team[0]) return false;
    const npc = await sql<{ id: string }>`select id from npcs where lower(name) = lower(${name}) limit 1`;
    const key = npc[0] ? `npc:${npc[0].id}` : `name:${name}`;
    await sql`
      insert into team_members (team_id, name, person_key, role)
      values (${team[0].id}, ${name}, ${key}, 'member')
    `;
    return true;
  });

export const setTeamRecruit = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { teamId: number; on: boolean }) => input)
  .handler(async ({ context, data }) => {
    if (typeof data.teamId !== "number") return false;
    const sql = await getSql();
    const team = await sql<{ id: number }>`select id from teams where id = ${data.teamId} and owner_id = ${context.userId}`;
    if (!team[0]) return false;
    await sql`update teams set recruiting = ${Boolean(data.on)} where id = ${team[0].id}`;
    return true;
  });

export const setTeamName = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { teamId: number; name: string }) => input)
  .handler(async ({ context, data }) => {
    const name = String(data.name ?? "").trim().slice(0, 32);
    if (!name || typeof data.teamId !== "number") return false;
    const sql = await getSql();
    const team = await sql<{ id: number }>`select id from teams where id = ${data.teamId} and owner_id = ${context.userId}`;
    if (!team[0]) return false;
    await sql`update teams set name = ${name} where id = ${team[0].id}`;
    return true;
  });

export const setTeamLogo = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { teamId: number; logo: string }) => input)
  .handler(async ({ context, data }) => {
    const logo = String(data.logo ?? "").trim().slice(0, 24);
    if (!logo || typeof data.teamId !== "number") return false;
    const sql = await getSql();
    const team = await sql<{ id: number }>`select id from teams where id = ${data.teamId} and owner_id = ${context.userId}`;
    if (!team[0]) return false;
    await sql`update teams set logo = ${logo} where id = ${team[0].id}`;
    return true;
  });

export const setTeamRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { teamId: number; name: string; captain: boolean }) => input)
  .handler(async ({ context, data }) => {
    const name = String(data.name ?? "").trim().slice(0, 40);
    if (!name || typeof data.teamId !== "number") return false;
    const sql = await getSql();
    const team = await sql<{ id: number }>`select id from teams where id = ${data.teamId} and owner_id = ${context.userId}`;
    if (!team[0]) return false;
    await sql`
      update team_members set role = ${data.captain ? "captain" : "member"}
      where team_id = ${team[0].id} and name = ${name}
    `;
    return true;
  });

export const logTeamMatch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { teamId: number; sport: string; opponent: string; outcome: string; mode: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const team = await sql<{ id: number; rating: number }>`
      select id, rating from teams where id = ${data.teamId} and owner_id = ${context.userId}
    `;
    if (!team[0]) return false;
    const mode = data.mode === "ranked" ? "ranked" : "casual";
    const outcome = data.outcome === "loss" ? "loss" : "win";
    await sql`
      insert into team_results (team_id, sport, opponent_name, outcome, mode)
      values (${team[0].id}, ${String(data.sport).slice(0, 40)}, ${String(data.opponent).trim().slice(0, 40) || "Gegner"}, ${outcome}, ${mode})
    `;
    if (mode === "ranked") {
      const current = num(team[0].rating);
      const next = elo(current, 1000, outcome === "win" ? 1 : 0, 20);
      await sql`update teams set rating = ${next} where id = ${team[0].id}`;
    }
    return true;
  });

function personIdOk(id: string) {
  return id.startsWith("npc:") || id.startsWith("user:") || id.startsWith("name:");
}

export const getMailbox = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(() => true)
  .handler(async ({ context }): Promise<MailMessage[]> => {
    const sql = await getSql();
    const userKey = `user:${context.userId}`;
    const rows = await sql<{
      id: number;
      from_id: string;
      from_name: string;
      to_id: string;
      to_name: string;
      body: string;
      created_at: string;
    }>`
      select id, from_id, from_name, to_id, to_name, body, created_at::text as created_at
      from messages
      where from_id = ${userKey} or to_id = ${userKey}
      order by id asc
      limit 200
    `;
    return rows.map((m) => ({
      id: num(m.id),
      fromId: m.from_id,
      fromName: m.from_name,
      toId: m.to_id,
      toName: m.to_name,
      body: m.body,
      createdAt: m.created_at,
    }));
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { toId: string; toName: string; body: string }) => input)
  .handler(async ({ context, data }) => {
    const toId = String(data.toId ?? "").trim().slice(0, 80);
    const toName = String(data.toName ?? "").trim().slice(0, 40);
    const body = String(data.body ?? "").trim().slice(0, 400);
    const meKey = `user:${context.userId}`;
    if (!toId || !toName || !body || !personIdOk(toId) || toId === meKey) return false;
    const sql = await getSql();
    const me = await sql<{ display_name: string }>`select display_name from profiles where user_id = ${context.userId}`;
    await sql`
      insert into messages (from_id, from_name, to_id, to_name, body)
      values (${meKey}, ${me[0]?.display_name ?? "Spieler"}, ${toId}, ${toName}, ${body})
    `;
    return true;
  });

export const markRead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { peerId: string }) => input)
  .handler(async ({ context, data }) => {
    const peerId = String(data.peerId ?? "").trim().slice(0, 80);
    if (!personIdOk(peerId)) return false;
    const sql = await getSql();
    const userKey = `user:${context.userId}`;
    const last = await sql<{ id: number }>`
      select id from messages
      where (from_id = ${peerId} and to_id = ${userKey}) or (from_id = ${userKey} and to_id = ${peerId})
      order by id desc
      limit 1
    `;
    const lastId = last[0] ? num(last[0].id) : 0;
    await sql`
      insert into thread_reads (user_id, peer_id, last_id) values (${context.userId}, ${peerId}, ${lastId})
      on conflict (user_id, peer_id) do update set last_id = ${lastId}
    `;
    return true;
  });
