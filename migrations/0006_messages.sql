create table if not exists messages (
  id serial primary key,
  from_id text not null,
  from_name text not null,
  to_id text not null,
  to_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists thread_reads (
  user_id text not null,
  peer_id text not null,
  last_id integer not null default 0,
  primary key (user_id, peer_id)
);

create table if not exists mail_ready (
  user_id text primary key
);
