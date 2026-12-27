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
