create table if not exists nutzer (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null,
  passwort text not null,
  rolle text not null default 'wanderer' check (rolle in ('wanderer', 'orga')),
  bild text,
  erstellt timestamptz not null default now()
);
create table if not exists sitzung (
  schluessel text primary key,
  nutzer uuid not null references nutzer on delete cascade,
  ablauf timestamptz not null
);
create index if not exists sitzung_nutzer on sitzung (nutzer);
create table if not exists ruecksetzen (
  schluessel text primary key,
  nutzer uuid not null references nutzer on delete cascade,
  ablauf timestamptz not null
);
create table if not exists stempel (
  nutzer uuid not null references nutzer on delete cascade,
  jahr int not null,
  bestaetigt timestamptz,
  bestaetigt_von uuid references nutzer on delete set null,
  gesehen boolean not null default false,
  angefragt timestamptz not null default now(),
  primary key (nutzer, jahr)
);
create table if not exists foto (
  id text primary key,
  url text not null,
  jahr int not null,
  name text not null default '',
  text text not null default '',
  typ text not null check (typ in ('foto', 'pass')),
  w int not null,
  h int not null,
  nutzer uuid references nutzer on delete set null,
  erstellt timestamptz not null default now()
);
create index if not exists foto_nutzer on foto (nutzer);
create table if not exists fehlversuch (
  wer text not null,
  zeit timestamptz not null default now()
);
create index if not exists fehlversuch_wer on fehlversuch (wer, zeit);

-- Nur der Betreiber sieht /admin
alter table nutzer add column if not exists chef boolean not null default false;
alter table nutzer add column if not exists zuletzt timestamptz;

-- Zählung ohne Cookies: "besucher" ist ein Hash mit täglich neuem Salz, keine IP
create table if not exists tagessalz (tag date primary key, salz text not null);
create table if not exists besuch (
  id uuid primary key,
  besucher text not null,
  beginn timestamptz not null default now(),
  zuletzt timestamptz not null default now(),
  sekunden int not null default 0,
  station int not null default 0,
  geraet text not null,
  system text not null,
  browser text not null,
  herkunft text not null default '',
  angemeldet boolean not null default false,
  fps int,
  ohne3d boolean not null default false
);
create index if not exists besuch_beginn on besuch (beginn);
create index if not exists besuch_besucher on besuch (besucher);
create table if not exists ereignis (
  id bigint generated always as identity primary key,
  besuch uuid not null references besuch on delete cascade,
  art text not null,
  wert text not null default '',
  zeit timestamptz not null default now()
);
create index if not exists ereignis_besuch on ereignis (besuch);
create index if not exists ereignis_art on ereignis (art, zeit);

-- Videos und Formate, die erst umgewandelt werden müssen
alter table foto add column if not exists art text not null default 'bild';
alter table foto add column if not exists video text;
alter table foto add column if not exists dauer int;
alter table foto add column if not exists stand text not null default 'fertig';
alter table foto add column if not exists fehler text;
alter table foto add column if not exists roh text unique;
