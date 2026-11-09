alter table venues add column if not exists city text not null default 'Berlin';

insert into venues (id, name, sports, lat, lng, radius_m, city) values
  ('hafen', 'Bolzplatz Hafen', 'fussball', 53.54510, 9.96680, 80, 'Hamburg')
on conflict (id) do nothing;

create table if not exists scoped_ratings (
  player_key text not null,
  player_name text not null,
  sport text not null,
  scope text not null,
  scope_id text not null,
  rating integer not null,
  primary key (player_key, sport, scope, scope_id)
);

insert into scoped_ratings (player_key, player_name, sport, scope, scope_id, rating)
select player_key, player_name, sport, 'city', 'Berlin', rating from sport_ratings
on conflict (player_key, sport, scope, scope_id) do nothing;

insert into sport_ratings (player_key, player_name, sport, rating) values
  ('name:Mara Lind', 'Mara Lind', 'fussball', 1310),
  ('name:Jonas Eck', 'Jonas Eck', 'fussball', 1175)
on conflict (player_key, sport) do nothing;

insert into scoped_ratings (player_key, player_name, sport, scope, scope_id, rating) values
  ('npc:n1', 'Lina Voss', 'fussball', 'court', 'bolz', 1264),
  ('npc:n2', 'Omar Keita', 'fussball', 'court', 'bolz', 1148),
  ('npc:n3', 'Kenan Aydin', 'basketball', 'court', 'court', 1088),
  ('npc:n4', 'Jule Hart', 'basketball', 'court', 'court', 1233),
  ('npc:n5', 'Nia Berg', 'tischtennis', 'court', 'platte', 1164),
  ('npc:n6', 'Theo Lang', 'tennis', 'court', 'sand', 1272),
  ('npc:n7', 'Sara Vogel', 'padel', 'court', 'padel', 1224),
  ('npc:n8', 'Piet Holm', 'padel', 'court', 'padel', 1076),
  ('name:Mara Lind', 'Mara Lind', 'fussball', 'city', 'Hamburg', 1310),
  ('name:Jonas Eck', 'Jonas Eck', 'fussball', 'city', 'Hamburg', 1175),
  ('name:Mara Lind', 'Mara Lind', 'fussball', 'court', 'hafen', 1288),
  ('name:Jonas Eck', 'Jonas Eck', 'fussball', 'court', 'hafen', 1196)
on conflict (player_key, sport, scope, scope_id) do nothing;
