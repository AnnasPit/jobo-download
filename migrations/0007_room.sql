alter table matches add column if not exists referee_key text;
alter table matches add column if not exists referee_name text not null default '';
alter table matches add column if not exists host_ready boolean not null default false;
alter table matches add column if not exists guest_ready boolean not null default false;
alter table matches add column if not exists ref_ready boolean not null default false;
alter table matches add column if not exists streaming boolean not null default false;
alter table matches add column if not exists started_at timestamptz;
