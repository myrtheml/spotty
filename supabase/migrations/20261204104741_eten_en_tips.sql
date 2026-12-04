-- 1. Eten: wanneer kun je er terecht voor een maaltijd (leeg = onbekend)
alter table public.plekken
  add column ontbijt boolean,
  add column lunch   boolean,
  add column diner   boolean;

-- 2. Tips van ouders ("Spot toevoegen"), zie DATA-REGELS.md sectie 3
create table public.tips (
  id            uuid primary key default gen_random_uuid(),
  naam          text not null check (char_length(btrim(naam)) between 1 and 120),
  soort         public.plek_soort not null,
  adres         text check (adres is null or char_length(adres) <= 200),
  maps_link     text check (
                  maps_link is null or (
                    char_length(maps_link) <= 500
                    and maps_link !~ '[[:space:]<>"''`]'
                    and maps_link ~ '^https://(maps\.app\.goo\.gl/|goo\.gl/maps/|(www\.)?google\.(com|nl)/maps([/?]|$)|maps\.google\.(com|nl)([/?]|$))'
                  )
                ),
  baby          boolean,
  dreumes       boolean,
  peuter        boolean,
  kleuter       boolean,
  binnen_buiten public.plek_binnen_buiten,
  terras        boolean,
  water         boolean,
  ontbijt       boolean,
  lunch         boolean,
  diner         boolean,
  tip           text check (tip is null or char_length(tip) <= 500),
  -- alleen voor de beheerder
  verwerkt      boolean not null default false,
  notitie       text,
  ingestuurd_op timestamptz not null default now(),
  constraint tips_adres_of_link check (nullif(btrim(adres), '') is not null or maps_link is not null)
);

alter table public.tips enable row level security;

-- Bezoekers mogen alleen een tip insturen, en alleen de inhoudsvelden invullen.
-- Geen lezen, wijzigen of verwijderen; verwerkt/notitie/ingestuurd_op zijn niet te zetten.
revoke all on public.tips from anon, authenticated;
grant insert (naam, soort, adres, maps_link, baby, dreumes, peuter, kleuter,
              binnen_buiten, terras, water, ontbijt, lunch, diner, tip)
  on public.tips to anon;

create policy "Bezoekers sturen een tip in"
  on public.tips for insert to anon
  with check (verwerkt = false);

-- 3. Eten invullen voor de eigen plekken uit plekken.xlsx
update public.plekken set ontbijt = true,  lunch = true, diner = true  where bron = 'eigen' and naam = 'Pierenbadje Westerpark';
update public.plekken set ontbijt = true,  lunch = true, diner = false where bron = 'eigen' and naam = 'Terrasmus';
update public.plekken set ontbijt = true,  lunch = true, diner = true  where bron = 'eigen' and naam = 'Hanna''s';
