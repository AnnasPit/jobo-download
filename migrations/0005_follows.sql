create table if not exists follows (
  follower_id text not null,
  following_id text not null,
  follower_name text not null,
  following_name text not null,
  primary key (follower_id, following_id)
);

create table if not exists close_friends (
  user_id text not null,
  person_id text not null,
  name text not null,
  primary key (user_id, person_id)
);

create table if not exists social_ready (
  user_id text primary key
);

insert into follows (follower_id, following_id, follower_name, following_name)
select 'user:' || f.user_id,
  case when n.id is not null then 'npc:' || n.id else 'name:' || f.name end,
  coalesce(p.display_name, 'Spieler'),
  f.name
from friends f
left join npcs n on n.name = f.name
left join profiles p on p.user_id = f.user_id
on conflict (follower_id, following_id) do nothing;
