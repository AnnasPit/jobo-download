alter table sport_ratings rename column sport to format;
alter table scoped_ratings rename column sport to format;

delete from sport_ratings;
delete from scoped_ratings;

insert into sport_ratings (player_key, player_name, format, rating) values
  ('npc:n1', 'Lina Voss', 'Lattenschießen', 1188),
  ('npc:n1', 'Lina Voss', '1 gegen 1', 1140),
  ('npc:n1', 'Lina Voss', '2 gegen 2', 1090),
  ('npc:n1', 'Lina Voss', 'Blitz 3+2', 1040),
  ('npc:n2', 'Omar Keita', 'Lattenschießen', 1210),
  ('npc:n2', 'Omar Keita', '1 gegen 1', 1240),
  ('npc:n2', 'Omar Keita', '2 gegen 2', 1160),
  ('npc:n3', 'Kenan Aydin', 'Horse', 1210),
  ('npc:n3', 'Kenan Aydin', '1 gegen 1', 1175),
  ('npc:n3', 'Kenan Aydin', '2 gegen 2', 1104),
  ('npc:n3', 'Kenan Aydin', 'Around the Clock', 1133),
  ('npc:n4', 'Jule Hart', 'Horse', 1096),
  ('npc:n4', 'Jule Hart', '1 gegen 1', 1060),
  ('npc:n4', 'Jule Hart', '2 gegen 2', 1122),
  ('npc:n5', 'Nia Berg', '1 gegen 1', 1164),
  ('npc:n6', 'Theo Lang', '1 gegen 1', 1272),
  ('npc:n7', 'Sara Vogel', '2 gegen 2', 1190),
  ('npc:n8', 'Piet Holm', '2 gegen 2', 1112),
  ('name:Mara Lind', 'Mara Lind', 'Lattenschießen', 1310),
  ('name:Mara Lind', 'Mara Lind', '1 gegen 1', 1288),
  ('name:Jonas Eck', 'Jonas Eck', '1 gegen 1', 1175),
  ('name:Jonas Eck', 'Jonas Eck', 'Best of 3', 1094)
on conflict (player_key, format) do nothing;

insert into scoped_ratings (player_key, player_name, format, scope, scope_id, rating)
select player_key, player_name, format, 'city', 'Berlin', rating from sport_ratings
where player_key not like 'name:%'
on conflict (player_key, format, scope, scope_id) do nothing;

insert into scoped_ratings (player_key, player_name, format, scope, scope_id, rating) values
  ('npc:n1', 'Lina Voss', 'Lattenschießen', 'court', 'bolz', 1264),
  ('npc:n2', 'Omar Keita', '1 gegen 1', 'court', 'bolz', 1248),
  ('npc:n3', 'Kenan Aydin', 'Horse', 'court', 'court', 1188),
  ('npc:n4', 'Jule Hart', 'Horse', 'court', 'court', 1233),
  ('npc:n5', 'Nia Berg', '1 gegen 1', 'court', 'platte', 1164),
  ('npc:n6', 'Theo Lang', '1 gegen 1', 'court', 'sand', 1272),
  ('npc:n7', 'Sara Vogel', '2 gegen 2', 'court', 'padel', 1224),
  ('npc:n8', 'Piet Holm', '2 gegen 2', 'court', 'padel', 1076),
  ('name:Mara Lind', 'Mara Lind', 'Lattenschießen', 'city', 'Hamburg', 1310),
  ('name:Jonas Eck', 'Jonas Eck', '1 gegen 1', 'city', 'Hamburg', 1175),
  ('name:Mara Lind', 'Mara Lind', '1 gegen 1', 'court', 'hafen', 1288),
  ('name:Jonas Eck', 'Jonas Eck', '1 gegen 1', 'court', 'hafen', 1196)
on conflict (player_key, format, scope, scope_id) do nothing;
