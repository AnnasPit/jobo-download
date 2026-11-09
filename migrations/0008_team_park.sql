alter table team_members add column if not exists person_key text not null default '';
alter table team_members add column if not exists role text not null default 'member';
alter table team_results add column if not exists place text not null default '';

update team_members set person_key = 'npc:n1', role = 'captain' where name = 'Lina Voss' and person_key = '';
update team_members set person_key = 'npc:n2', role = 'captain' where name = 'Omar Keita' and person_key = '';

insert into team_members (team_id, name, person_key, role)
select t.id, 'Jule Hart', 'npc:n4', 'member'
from teams t
where t.name = 'Nachtkante'
  and not exists (select 1 from team_members x where x.team_id = t.id and x.name = 'Jule Hart');

insert into teams (name, owner_id, rating)
select 'Court Crew', 'world', 1210
where not exists (select 1 from teams where name = 'Court Crew');

insert into teams (name, owner_id, rating)
select 'Box', 'world', 1140
where not exists (select 1 from teams where name = 'Box');

insert into team_members (team_id, name, person_key, role)
select t.id, m.name, m.person_key, m.role
from teams t
join (values
  ('Kenan Aydin', 'npc:n3', 'captain'),
  ('Jule Hart', 'npc:n4', 'member')
) as m(name, person_key, role) on true
where t.name = 'Court Crew'
  and not exists (select 1 from team_members x where x.team_id = t.id and x.name = m.name);

insert into team_members (team_id, name, person_key, role)
select t.id, m.name, m.person_key, m.role
from teams t
join (values
  ('Sara Vogel', 'npc:n7', 'captain'),
  ('Piet Holm', 'npc:n8', 'captain'),
  ('Nia Berg', 'npc:n5', 'member')
) as m(name, person_key, role) on true
where t.name = 'Box'
  and not exists (select 1 from team_members x where x.team_id = t.id and x.name = m.name);

insert into team_results (team_id, sport, opponent_name, outcome, mode, place)
select t.id, s.sport, s.opponent, s.outcome, 'ranked', s.place
from teams t
join (values
  ('Nachtkante', 'fussball', 'Court Crew', 'win', 'bolz'),
  ('Nachtkante', 'fussball', 'Court Crew', 'win', 'bolz'),
  ('Nachtkante', 'fussball', 'Box', 'loss', 'bolz'),
  ('Nachtkante', 'fussball', 'Box', 'win', 'bolz'),
  ('Court Crew', 'basketball', 'Nachtkante', 'win', 'court'),
  ('Court Crew', 'basketball', 'Box', 'win', 'court'),
  ('Court Crew', 'basketball', 'Nachtkante', 'loss', 'court'),
  ('Box', 'padel', 'Nachtkante', 'win', 'padel'),
  ('Box', 'padel', 'Court Crew', 'win', 'padel'),
  ('Box', 'padel', 'Nachtkante', 'loss', 'padel'),
  ('Box', 'padel', 'Court Crew', 'win', 'padel')
) as s(team, sport, opponent, outcome, place) on s.team = t.name
where not exists (select 1 from team_results r where r.team_id = t.id and r.place = s.place);
