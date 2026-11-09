alter table teams add column if not exists recruiting boolean not null default false;

update teams set recruiting = true where owner_id = 'world';
