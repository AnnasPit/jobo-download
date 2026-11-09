alter table posts add column if not exists source text not null default 'jobo';
alter table posts add column if not exists source_url text;
alter table posts add column if not exists image_url text;

create table if not exists post_likes (
  post_id integer not null,
  user_id text not null,
  primary key (post_id, user_id)
);

create table if not exists post_comments (
  id serial primary key,
  post_id integer not null,
  user_id text not null,
  author_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

update posts set image_url = '/figures/mira.jpg' where author_name = 'Lina Voss' and image_url is null;
update posts set image_url = '/figures/kian.jpg' where author_name = 'Omar Keita' and image_url is null;
update posts set image_url = '/figures/rem.jpg' where author_name = 'Kenan Aydin' and image_url is null;
update posts set image_url = '/figures/nova.jpg' where author_name = 'Sara Vogel' and image_url is null;
update posts set image_url = '/figures/mira.jpg' where author_name = 'Nia Berg' and image_url is null;

insert into post_comments (post_id, user_id, author_name, body)
select p.id, 'world', 'Omar Keita', 'Ich bin da, nächstes Tor.'
from posts p
where p.author_name = 'Lina Voss' and p.kind = 'post'
  and not exists (select 1 from post_comments)
limit 1;
