alter table teams add column if not exists logo text not null default '';

update teams set logo = 'crest:lion' where name = 'Nachtkante';
update teams set logo = 'crest:eagle' where name = 'Court Crew';
update teams set logo = 'crest:wolf' where name = 'Box';
