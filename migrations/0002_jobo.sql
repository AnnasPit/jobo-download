create table if not exists profiles (
  user_id text primary key,
  display_name text not null,
  figure_id text not null default 'nova',
  fairplay integer not null default 0,
  skill integer not null default 0,
  votes integer not null default 0
);

create table if not exists venues (
  id text primary key,
  name text not null,
  sports text not null,
  lat double precision not null,
  lng double precision not null,
  radius_m integer not null
);

create table if not exists npcs (
  id text primary key,
  venue_id text not null,
  name text not null,
  figure_id text not null,
  fairplay integer not null,
  skill integer not null,
  votes integer not null default 3,
  live boolean not null default false,
  sport text not null
);

create table if not exists checkins (
  user_id text primary key,
  venue_id text not null,
  at timestamptz not null default now()
);

create table if not exists sport_ratings (
  player_key text not null,
  player_name text not null,
  sport text not null,
  rating integer not null,
  primary key (player_key, sport)
);

create table if not exists matches (
  id serial primary key,
  creator_id text not null,
  sport text not null,
  format text not null,
  mode text not null,
  place text not null,
  opponent_label text not null,
  opponent_key text,
  partner_label text,
  score text not null default '',
  winner text not null default '',
  aborted boolean not null default false,
  vs_computer boolean not null default false,
  status text not null,
  created_at timestamptz not null default now()
);

create table if not exists ratings (
  id serial primary key,
  match_id integer not null,
  rater_id text not null,
  target_key text not null,
  target_label text not null,
  fairplay integer not null,
  skill integer not null,
  comment text not null
);

create table if not exists friends (
  user_id text not null,
  name text not null,
  primary key (user_id, name)
);

create table if not exists teams (
  id serial primary key,
  name text not null,
  owner_id text not null,
  rating integer not null default 1000
);

create table if not exists team_members (
  id serial primary key,
  team_id integer not null,
  name text not null
);

create table if not exists team_results (
  id serial primary key,
  team_id integer not null,
  sport text not null,
  opponent_name text not null,
  outcome text not null,
  mode text not null
);

create table if not exists posts (
  id serial primary key,
  user_id text not null,
  author_name text not null,
  body text not null,
  code text,
  kind text not null,
  created_at timestamptz not null default now()
);

create table if not exists live_flags (
  user_id text primary key,
  filming boolean not null default false,
  sport text
);

insert into venues (id, name, sports, lat, lng, radius_m) values
  ('bolz', 'Bolzplatz Admiral', 'fussball', 52.49560, 13.41380, 80),
  ('court', 'Court Chamisso', 'basketball', 52.49655, 13.41380, 70),
  ('platte', 'Platte Skalitzer', 'tischtennis', 52.49560, 13.41555, 70),
  ('sand', 'Sandplatz Böckler', 'tennis', 52.49470, 13.41380, 70),
  ('padel', 'Padelbox Park', 'padel', 52.49560, 13.41215, 70)
on conflict (id) do nothing;

insert into npcs (id, venue_id, name, figure_id, fairplay, skill, votes, live, sport) values
  ('n1', 'bolz', 'Lina Voss', 'mira', 92, 74, 6, true, 'fussball'),
  ('n2', 'bolz', 'Omar Keita', 'kian', 61, 90, 5, false, 'fussball'),
  ('n3', 'court', 'Kenan Aydin', 'rem', 70, 86, 4, true, 'basketball'),
  ('n4', 'court', 'Jule Hart', 'nova', 84, 77, 5, false, 'basketball'),
  ('n5', 'platte', 'Nia Berg', 'mira', 95, 68, 4, false, 'tischtennis'),
  ('n6', 'sand', 'Theo Lang', 'kian', 58, 88, 3, false, 'tennis'),
  ('n7', 'padel', 'Sara Vogel', 'nova', 87, 81, 4, true, 'padel'),
  ('n8', 'padel', 'Piet Holm', 'rem', 73, 79, 4, false, 'padel')
on conflict (id) do nothing;

insert into sport_ratings (player_key, player_name, sport, rating) values
  ('npc:n1', 'Lina Voss', 'fussball', 1188),
  ('npc:n2', 'Omar Keita', 'fussball', 1240),
  ('npc:n3', 'Kenan Aydin', 'basketball', 1210),
  ('npc:n4', 'Jule Hart', 'basketball', 1096),
  ('npc:n5', 'Nia Berg', 'tischtennis', 1164),
  ('npc:n6', 'Theo Lang', 'tennis', 1272),
  ('npc:n7', 'Sara Vogel', 'padel', 1190),
  ('npc:n8', 'Piet Holm', 'padel', 1112),
  ('npc:n1', 'Lina Voss', 'schach', 1040),
  ('npc:n3', 'Kenan Aydin', 'darts', 1133)
on conflict (player_key, sport) do nothing;

insert into teams (name, owner_id, rating)
select 'Nachtkante', 'world', 1164
where not exists (select 1 from teams where name = 'Nachtkante');

insert into team_members (team_id, name)
select t.id, m.name
from teams t
join (values ('Lina Voss'), ('Omar Keita')) as m(name) on true
where t.name = 'Nachtkante'
  and not exists (select 1 from team_members x where x.team_id = t.id and x.name = m.name);

insert into posts (user_id, author_name, body, code, kind)
select * from (values
  ('world', 'Lina Voss', 'Lattenschießen, bis die Laternen ausgehen.', null, 'post'),
  ('world', 'Omar Keita', 'Code am Maschendraht, dritte Latte von links.', 'NACHT-14', 'post'),
  ('world', 'Kenan Aydin', 'Horse bis H. Wer kommt auf den Court?', null, 'post'),
  ('world', 'Sara Vogel', 'Padelbox ist frei. Zwei gegen zwei, casual.', null, 'story'),
  ('world', 'Nia Berg', 'Platte Skalitzer, Schläger liegt unten.', 'PLATTE-3', 'story')
) as v(user_id, author_name, body, code, kind)
where not exists (select 1 from posts);
