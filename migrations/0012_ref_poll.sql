alter table matches add column if not exists ref_ok text not null default '';

create table if not exists polls (
  id serial primary key,
  match_id integer not null,
  author_key text not null,
  author_name text not null,
  question text not null,
  created_at timestamptz not null default now()
);

create table if not exists poll_votes (
  poll_id integer not null,
  voter_key text not null,
  choice text not null,
  primary key (poll_id, voter_key)
);
