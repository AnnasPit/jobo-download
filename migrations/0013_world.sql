alter table venues add column if not exists kind text not null default 'court';
alter table venues add column if not exists info text not null default '';
alter table profiles add column if not exists xp integer not null default 0;

create table if not exists garden_cells (
  user_id text not null,
  col integer not null,
  row integer not null,
  item_id text not null,
  primary key (user_id, col, row)
);

create table if not exists inventory (
  user_id text not null,
  item_id text not null,
  qty integer not null,
  primary key (user_id, item_id)
);

create table if not exists reward_log (
  user_id text not null,
  reward_key text not null,
  xp integer not null,
  note text not null,
  at timestamptz not null default now(),
  primary key (user_id, reward_key)
);

create table if not exists workouts (
  id serial primary key,
  user_id text not null,
  title text not null,
  note text not null default '',
  seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists workout_sets (
  id serial primary key,
  workout_id integer not null,
  exercise text not null,
  muscle text not null default '',
  reps integer not null,
  weight_kg double precision not null default 0
);

create table if not exists runs (
  id serial primary key,
  user_id text not null,
  meters integer not null,
  seconds integer not null,
  path jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists presence (
  user_id text not null,
  room_id text not null,
  display_name text not null,
  character_id text not null,
  x double precision not null,
  y double precision not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, room_id)
);

insert into venues (id, name, sports, lat, lng, radius_m, city, kind, info) values
  ('gym-kanal', 'Studio Kanal', 'fitness', 52.49620, 13.41620, 80, 'Berlin', 'gym', 'Simuliertes Studio. Check-in bestätigt nur die Anwesenheit in JoBo, keine Mitgliedschaft.'),
  ('gym-box', 'Box Kreuzberg', 'fitness', 52.49420, 13.41100, 80, 'Berlin', 'gym', 'Simuliertes Studio nahe dem Bolzplatz. Kein echter Zutritt.')
on conflict (id) do nothing;
