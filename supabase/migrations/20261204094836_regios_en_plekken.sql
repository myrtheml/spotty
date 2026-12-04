-- Spotty: regio's en plekken (volgens DATA-REGELS.md v0.1)

-- Keuzelijsten (geven ook een dropdown in de tabel-editor)
create type public.plek_soort as enum ('speeltuin', 'kinderboerderij', 'zwembad', 'restaurant-cafe', 'binnenspeeltuin', 'overig');
create type public.plek_binnen_buiten as enum ('binnen', 'buiten', 'beide');
create type public.plek_bron as enum ('eigen', 'tip-ouder', 'osm');

-- Regio's
create table public.regios (
  id            text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  naam          text not null check (char_length(btrim(naam)) between 1 and 80),
  centrum_lat   double precision not null check (centrum_lat between 50.7 and 53.6),
  centrum_lon   double precision not null check (centrum_lon between 3.3 and 7.3),
  actief        boolean not null default false,
  aangemaakt_op timestamptz not null default now()
);

-- Plekken
create table public.plekken (
  id            uuid primary key default gen_random_uuid(),
  naam          text not null check (char_length(btrim(naam)) between 1 and 120),
  soort         public.plek_soort not null,
  regio         text not null references public.regios (id) on update cascade on delete restrict,
  lat           double precision not null check (lat between 50.7 and 53.6),
  lon           double precision not null check (lon between 3.3 and 7.3),
  adres         text check (adres is null or char_length(adres) <= 200),
  baby          boolean,
  dreumes       boolean,
  peuter        boolean,
  kleuter       boolean,
  binnen_buiten public.plek_binnen_buiten,
  terras        boolean,
  water         boolean,
  tip           text check (tip is null or char_length(tip) <= 500),
  bron          public.plek_bron not null default 'eigen',
  maps_link     text check (
                  maps_link is null or (
                    char_length(maps_link) <= 500
                    and maps_link !~ '[[:space:]<>"''`]'
                    and maps_link ~ '^https://(maps\.app\.goo\.gl/|goo\.gl/maps/|(www\.)?google\.(com|nl)/maps([/?]|$)|maps\.google\.(com|nl)([/?]|$))'
                  )
                ),
  zichtbaar     boolean not null default false,
  aangemaakt_op timestamptz not null default now(),
  bijgewerkt_op timestamptz not null default now()
);
create index plekken_regio_idx on public.plekken (regio);

-- bijgewerkt_op automatisch bijhouden
create function public.zet_bijgewerkt_op()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.bijgewerkt_op := now();
  return new;
end;
$$;
revoke execute on function public.zet_bijgewerkt_op() from public, anon, authenticated;

create trigger plekken_bijgewerkt_op
  before update on public.plekken
  for each row execute function public.zet_bijgewerkt_op();

-- Row Level Security: de database dwingt af
alter table public.regios  enable row level security;
alter table public.plekken enable row level security;

-- Rechten: bezoekers (anon) alleen lezen; ingelogde gebruikers niets
revoke all on public.regios, public.plekken from anon, authenticated;
grant select on public.regios, public.plekken to anon;

create policy "Bezoekers lezen actieve regio's"
  on public.regios for select to anon
  using (actief);

create policy "Bezoekers lezen zichtbare plekken in actieve regio's"
  on public.plekken for select to anon
  using (
    zichtbaar
    and exists (select 1 from public.regios r where r.id = plekken.regio and r.actief)
  );

-- Startregio
insert into public.regios (id, naam, centrum_lat, centrum_lon, actief)
values ('amsterdam', 'Amsterdam', 52.3728, 4.8936, true);
