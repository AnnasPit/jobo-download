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
