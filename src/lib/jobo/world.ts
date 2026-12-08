import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { GARDEN_ITEMS, STARTER_ITEMS, levelFromXp, pathMeters, withinReach } from "@/lib/jobo/rooms";

const CHECKIN_XP = 15;
const WORKOUT_XP = 25;
const RUN_XP = 20;

function num(v: unknown) {
  return typeof v === "number" ? v : Number(v);
}

function dayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

export async function ensureWorld(sql: Sql) {
  await sql`alter table venues add column if not exists kind text not null default 'court'`;
  await sql`alter table venues add column if not exists info text not null default ''`;
  await sql`alter table profiles add column if not exists xp integer not null default 0`;
  await sql`
    create table if not exists garden_cells (
      user_id text not null,
      col integer not null,
      row integer not null,
      item_id text not null,
      primary key (user_id, col, row)
    )
  `;
  await sql`
    create table if not exists inventory (
      user_id text not null,
      item_id text not null,
      qty integer not null,
      primary key (user_id, item_id)
    )
  `;
  await sql`
    create table if not exists reward_log (
      user_id text not null,
      reward_key text not null,
      xp integer not null,
      note text not null,
      at timestamptz not null default now(),
      primary key (user_id, reward_key)
    )
  `;
  await sql`
    create table if not exists workouts (
      id serial primary key,
      user_id text not null,
      title text not null,
      note text not null default '',
      seconds integer not null default 0,
      created_at timestamptz not null default now()
    )
  `;
  await sql`
    create table if not exists workout_sets (
      id serial primary key,
      workout_id integer not null,
      exercise text not null,
      muscle text not null default '',
      reps integer not null,
      weight_kg double precision not null default 0
    )
  `;
  await sql`
    create table if not exists runs (
      id serial primary key,
      user_id text not null,
      meters integer not null,
      seconds integer not null,
      path jsonb not null,
      created_at timestamptz not null default now()
    )
  `;
  await sql`
    create table if not exists presence (
      user_id text not null,
      room_id text not null,
      display_name text not null,
      character_id text not null,
      x double precision not null,
      y double precision not null,
      updated_at timestamptz not null default now(),
      primary key (user_id, room_id)
    )
  `;
  await sql`
    insert into venues (id, name, sports, lat, lng, radius_m, city, kind, info) values
      ('gym-kanal', 'Studio Kanal', 'fitness', 52.49620, 13.41620, 80, 'Berlin', 'gym', 'Simuliertes Studio. Check-in bestätigt nur die Anwesenheit in JoBo.'),
      ('gym-box', 'Box Kreuzberg', 'fitness', 52.49420, 13.41100, 80, 'Berlin', 'gym', 'Simuliertes Studio. Kein echter Zutritt.')
    on conflict (id) do nothing
  `;
}

async function grant(sql: Sql, userId: string, key: string, xp: number, note: string) {
  const inserted = await sql<{ xp: number }>`
    insert into reward_log (user_id, reward_key, xp, note)
    values (${userId}, ${key}, ${xp}, ${note})
    on conflict (user_id, reward_key) do nothing
    returning xp
  `;
  if (!inserted[0]) return 0;
  await sql`update profiles set xp = xp + ${xp} where user_id = ${userId}`;
  return xp;
}

async function seedInventory(sql: Sql, userId: string) {
  const rows = await sql<{ n: number }>`select count(*) as n from inventory where user_id = ${userId}`;
  if (num(rows[0]?.n) > 0) return;
  for (const item of STARTER_ITEMS) {
    await sql`
      insert into inventory (user_id, item_id, qty) values (${userId}, ${item.id}, ${item.qty})
      on conflict (user_id, item_id) do nothing
    `;
  }
}

export type WorldSnapshot = {
  xp: number;
  level: number;
  inventory: { itemId: string; qty: number; label: string; mark: string; color: string }[];
  garden: { col: number; row: number; itemId: string }[];
  workouts: {
    id: number;
    title: string;
    note: string;
    seconds: number;
    createdAt: string;
    sets: { exercise: string; muscle: string; reps: number; weightKg: number }[];
  }[];
  runs: { id: number; meters: number; seconds: number; createdAt: string }[];
  rewards: { key: string; xp: number; note: string; at: string }[];
};

async function snapshot(sql: Sql, userId: string): Promise<WorldSnapshot> {
  await seedInventory(sql, userId);
  const profile = await sql<{ xp: number }>`select xp from profiles where user_id = ${userId}`;
  const xp = num(profile[0]?.xp ?? 0);
  const inventory = await sql<{ item_id: string; qty: number }>`select item_id, qty from inventory where user_id = ${userId}`;
  const garden = await sql<{ col: number; row: number; item_id: string }>`
    select col, row, item_id from garden_cells where user_id = ${userId}
  `;
  const workouts = await sql<{ id: number; title: string; note: string; seconds: number; created_at: string }>`
    select id, title, note, seconds, created_at::text as created_at
    from workouts where user_id = ${userId} order by id desc limit 20
  `;
  const sets = await sql<{ workout_id: number; exercise: string; muscle: string; reps: number; weight_kg: number }>`
    select s.workout_id, s.exercise, s.muscle, s.reps, s.weight_kg
    from workout_sets s
    join workouts w on w.id = s.workout_id
    where w.user_id = ${userId}
    order by s.id desc
    limit 200
  `;
  const runs = await sql<{ id: number; meters: number; seconds: number; created_at: string }>`
    select id, meters, seconds, created_at::text as created_at from runs
    where user_id = ${userId} order by id desc limit 20
  `;
  const rewards = await sql<{ reward_key: string; xp: number; note: string; at: string }>`
    select reward_key, xp, note, at::text as at from reward_log
    where user_id = ${userId} order by at desc limit 12
  `;
  const catalog = new Map(GARDEN_ITEMS.map((item) => [item.id, item]));
  return {
    xp,
    level: levelFromXp(xp),
    inventory: inventory.map((row) => {
      const item = catalog.get(row.item_id as (typeof GARDEN_ITEMS)[number]["id"]);
      return {
        itemId: row.item_id,
        qty: num(row.qty),
        label: item?.label ?? row.item_id,
        mark: item?.mark ?? "?",
        color: item?.color ?? "#a8b3a0",
      };
    }),
    garden: garden.map((cell) => ({ col: num(cell.col), row: num(cell.row), itemId: cell.item_id })),
    workouts: workouts.map((workout) => ({
      id: num(workout.id),
      title: workout.title,
      note: workout.note,
      seconds: num(workout.seconds),
      createdAt: workout.created_at,
      sets: sets
        .filter((set) => num(set.workout_id) === num(workout.id))
        .map((set) => ({
          exercise: set.exercise,
          muscle: set.muscle,
          reps: num(set.reps),
          weightKg: num(set.weight_kg),
        })),
    })),
    runs: runs.map((run) => ({
      id: num(run.id),
      meters: num(run.meters),
      seconds: num(run.seconds),
      createdAt: run.created_at,
    })),
    rewards: rewards.map((row) => ({ key: row.reward_key, xp: num(row.xp), note: row.note, at: row.at })),
  };
}

export const getWorld = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await ensureWorld(sql);
    return snapshot(sql, context.userId);
  });

export const saveGarden = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((cells: { col: number; row: number; itemId: string }[]) => (Array.isArray(cells) ? cells : []))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await ensureWorld(sql);
    await seedInventory(sql, context.userId);
    const clean = data
      .filter((cell) => Number.isInteger(cell.col) && Number.isInteger(cell.row) && typeof cell.itemId === "string")
      .filter((cell) => cell.col >= 0 && cell.col < 6 && cell.row >= 0 && cell.row < 6)
      .slice(0, 36);
    const counts = new Map<string, number>();
    for (const cell of clean) counts.set(cell.itemId, (counts.get(cell.itemId) ?? 0) + 1);
    const stock = await sql<{ item_id: string; qty: number }>`select item_id, qty from inventory where user_id = ${context.userId}`;
    const placed = await sql<{ item_id: string; n: number }>`
      select item_id, count(*) as n from garden_cells where user_id = ${context.userId} group by item_id
    `;
    const have = new Map(stock.map((row) => [row.item_id, num(row.qty)]));
    for (const row of placed) have.set(row.item_id, (have.get(row.item_id) ?? 0) + num(row.n));
    for (const [itemId, need] of counts) {
      if ((have.get(itemId) ?? 0) < need) throw new Error("Nicht genug im Inventar");
    }
    await sql`delete from garden_cells where user_id = ${context.userId}`;
    for (const [itemId, owned] of have) {
      const left = owned - (counts.get(itemId) ?? 0);
      await sql`
        insert into inventory (user_id, item_id, qty) values (${context.userId}, ${itemId}, ${left})
        on conflict (user_id, item_id) do update set qty = ${left}
      `;
    }
    for (const cell of clean) {
      await sql`
        insert into garden_cells (user_id, col, row, item_id)
        values (${context.userId}, ${cell.col}, ${cell.row}, ${cell.itemId})
      `;
    }
    return snapshot(sql, context.userId);
  });

export const visitGarden = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((ownerId: string) => (typeof ownerId === "string" ? ownerId.slice(0, 80) : ""))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await ensureWorld(sql);
    const owner = data.startsWith("user:") ? data.slice(5) : data;
    if (owner !== context.userId) {
      const link = await sql<{ following_id: string }>`
        select following_id from follows
        where follower_id = ${`user:${context.userId}`} and following_id = ${`user:${owner}`}
      `;
      if (!link[0]) throw new Error("Nur Gärten von Leuten, denen du folgst");
    }
    const cells = await sql<{ col: number; row: number; item_id: string }>`
      select col, row, item_id from garden_cells where user_id = ${owner}
    `;
    const profile = await sql<{ display_name: string; xp: number }>`
      select display_name, xp from profiles where user_id = ${owner}
    `;
    return {
      ownerName: profile[0]?.display_name ?? "Spieler",
      level: levelFromXp(num(profile[0]?.xp ?? 0)),
      garden: cells.map((cell) => ({ col: num(cell.col), row: num(cell.row), itemId: cell.item_id })),
      editable: owner === context.userId,
    };
  });

export const checkInPlace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { venueId: string; lat: number; lng: number }) => input)
  .handler(async ({ context, data }) => {
    const venueId = String(data.venueId ?? "").slice(0, 40);
    const lat = Number(data.lat);
    const lng = Number(data.lng);
    if (!venueId || !Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error("Standort fehlt");
    const sql = await getSql();
    await ensureWorld(sql);
    const venue = (
      await sql<{ id: string; lat: number; lng: number; radius_m: number }>`
        select id, lat, lng, radius_m from venues where id = ${venueId}
      `
    )[0];
    if (!venue) throw new Error("Platz unbekannt");
    const distance = haversine({ lat, lng }, { lat: num(venue.lat), lng: num(venue.lng) });
    if (!withinReach(distance, num(venue.radius_m))) throw new Error("Zu weit weg");
    await sql`
      insert into checkins (user_id, venue_id) values (${context.userId}, ${venueId})
      on conflict (user_id) do update set venue_id = ${venueId}, at = now()
    `;
    const gained = await grant(sql, context.userId, `checkin:${dayKey()}`, CHECKIN_XP, "Check-in");
    return { ok: true, xp: gained };
  });

export const saveWorkout = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      title: string;
      note?: string;
      seconds: number;
      sets: { exercise: string; muscle?: string; reps: number; weightKg: number }[];
    }) => input,
  )
  .handler(async ({ context, data }) => {
    const title = String(data.title ?? "").trim().slice(0, 40);
    const sets = (Array.isArray(data.sets) ? data.sets : []).slice(0, 40);
    if (!title || sets.length === 0) throw new Error("Training unvollständig");
    const sql = await getSql();
    await ensureWorld(sql);
    const seconds = Math.max(0, Math.min(8 * 3600, Math.round(Number(data.seconds) || 0)));
    const created = await sql<{ id: number }>`
      insert into workouts (user_id, title, note, seconds)
      values (${context.userId}, ${title}, ${String(data.note ?? "").slice(0, 200)}, ${seconds})
      returning id
    `;
    const id = num(created[0]?.id);
    for (const set of sets) {
      const exercise = String(set.exercise ?? "").trim().slice(0, 40);
      const reps = Math.round(Number(set.reps));
      const weight = Number(set.weightKg);
      if (!exercise || !Number.isFinite(reps) || reps < 1 || reps > 200) continue;
      if (!Number.isFinite(weight) || weight < 0 || weight > 500) continue;
      await sql`
        insert into workout_sets (workout_id, exercise, muscle, reps, weight_kg)
        values (${id}, ${exercise}, ${String(set.muscle ?? "").slice(0, 24)}, ${reps}, ${weight})
      `;
    }
    const gained = await grant(sql, context.userId, `workout:${id}`, WORKOUT_XP, "Training");
    const state = await snapshot(sql, context.userId);
    return { ...state, gained };
  });

export const saveRun = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { seconds: number; points: { lat: number; lng: number }[] }) => input)
  .handler(async ({ context, data }) => {
    const points = (Array.isArray(data.points) ? data.points : [])
      .filter((point) => Number.isFinite(Number(point.lat)) && Number.isFinite(Number(point.lng)))
      .slice(0, 2000)
      .map((point) => ({ lat: Number(point.lat), lng: Number(point.lng) }));
    const seconds = Math.max(0, Math.min(8 * 3600, Math.round(Number(data.seconds) || 0)));
    if (points.length < 2 || seconds < 1) throw new Error("Lauf zu kurz");
    const meters = pathMeters(points);
    const sql = await getSql();
    await ensureWorld(sql);
    await sql`
      insert into runs (user_id, meters, seconds, path)
      values (${context.userId}, ${meters}, ${seconds}, ${JSON.stringify(points)}::jsonb)
    `;
    const gained = meters >= 200 && seconds >= 60 ? await grant(sql, context.userId, `run:${dayKey()}`, RUN_XP, "Lauf") : 0;
    const state = await snapshot(sql, context.userId);
    return { ...state, meters, gained };
  });

export const pulsePresence = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { roomId: string; x: number; y: number; name: string; characterId: string }) => input)
  .handler(async ({ context, data }) => {
    const roomId = String(data.roomId ?? "").slice(0, 40);
    if (!roomId) return [];
    const sql = await getSql();
    await ensureWorld(sql);
    await sql`
      insert into presence (user_id, room_id, display_name, character_id, x, y, updated_at)
      values (${context.userId}, ${roomId}, ${String(data.name ?? "Spieler").slice(0, 32)}, ${String(data.characterId ?? "character-01").slice(0, 40)}, ${Number(data.x) || 0}, ${Number(data.y) || 0}, now())
      on conflict (user_id, room_id) do update
        set display_name = excluded.display_name,
            character_id = excluded.character_id,
            x = excluded.x,
            y = excluded.y,
            updated_at = now()
    `;
    const rows = await sql<{ user_id: string; display_name: string; character_id: string; x: number; y: number }>`
      select user_id, display_name, character_id, x, y from presence
      where room_id = ${roomId} and updated_at > now() - interval '20 seconds' and user_id <> ${context.userId}
    `;
    return rows.map((row) => ({
      id: row.user_id,
      name: row.display_name,
      characterId: row.character_id,
      x: num(row.x),
      y: num(row.y),
    }));
  });
