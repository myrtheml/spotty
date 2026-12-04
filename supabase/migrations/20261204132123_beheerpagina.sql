-- Beheerpagina: één beheerder, herkend via de tabel beheerders (DATA-REGELS.md v0.2, sectie 2 en 3).
-- Ingelogd zijn alleen geeft nergens recht op: elke policy voor authenticated controleert private.is_beheerder().

-- 1. Wie is beheerder? Alleen de eigenaar vult deze tabel, via het dashboard.
create table public.beheerders (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  aangemaakt_op timestamptz not null default now()
);
alter table public.beheerders enable row level security;
revoke all on public.beheerders from anon, authenticated;
-- Bewust geen policies: via de API is deze tabel niet te lezen of te wijzigen.

-- 2. Controlefunctie in een schema dat niet via de API bereikbaar is
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_beheerder()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.beheerders b where b.user_id = (select auth.uid()));
$$;
revoke execute on function private.is_beheerder() from public, anon;
grant execute on function private.is_beheerder() to authenticated;

-- 3. Regio's: beheerder mag alles lezen (voor de keuzelijst)
grant select on public.regios to authenticated;
create policy "Beheerder leest alle regio's"
  on public.regios for select to authenticated
  using ((select private.is_beheerder()));

-- 4. Plekken: beheerder leest alles, voegt toe en wijzigt inhoudsvelden. Geen delete (verbergen = zichtbaar op nee).
grant select on public.plekken to authenticated;
grant insert (naam, soort, regio, lat, lon, adres, baby, dreumes, peuter, kleuter, binnen_buiten,
              terras, water, ontbijt, lunch, diner, borrel, tip, bron, maps_link, zichtbaar)
  on public.plekken to authenticated;
grant update (naam, soort, regio, lat, lon, adres, baby, dreumes, peuter, kleuter, binnen_buiten,
              terras, water, ontbijt, lunch, diner, borrel, tip, maps_link, zichtbaar)
  on public.plekken to authenticated;
create policy "Beheerder leest alle plekken"
  on public.plekken for select to authenticated
  using ((select private.is_beheerder()));
create policy "Beheerder voegt plekken toe"
  on public.plekken for insert to authenticated
  with check ((select private.is_beheerder()) and bron in ('eigen', 'tip-ouder'));
create policy "Beheerder wijzigt plekken"
  on public.plekken for update to authenticated
  using ((select private.is_beheerder()))
  with check ((select private.is_beheerder()));

-- 5. Tips: beheerder leest, verwerkt (verwerkt/notitie) en verwijdert spam
grant select, delete on public.tips to authenticated;
grant update (verwerkt, notitie) on public.tips to authenticated;
create policy "Beheerder leest tips"
  on public.tips for select to authenticated
  using ((select private.is_beheerder()));
create policy "Beheerder verwerkt tips"
  on public.tips for update to authenticated
  using ((select private.is_beheerder()))
  with check ((select private.is_beheerder()));
create policy "Beheerder verwijdert tips"
  on public.tips for delete to authenticated
  using ((select private.is_beheerder()));

-- 6. Tip goedkeuren in één keer: plek maken + tip op verwerkt.
-- security invoker: draait met de rechten van de ingelogde gebruiker, dus alle RLS hierboven geldt.
create or replace function public.keur_tip_goed(p_tip uuid, p_lat double precision, p_lon double precision, p_regio text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t public.tips;
  nieuw uuid;
begin
  if not (select private.is_beheerder()) then
    raise exception 'Geen toestemming' using errcode = '42501';
  end if;
  select * into t from public.tips where id = p_tip and verwerkt = false for update;
  if not found then
    raise exception 'Tip niet gevonden of al verwerkt';
  end if;
  insert into public.plekken (naam, soort, regio, lat, lon, adres, baby, dreumes, peuter, kleuter,
    binnen_buiten, terras, water, ontbijt, lunch, diner, borrel, tip, maps_link, bron, zichtbaar)
  values (btrim(t.naam), t.soort, p_regio, p_lat, p_lon, nullif(btrim(t.adres), ''), t.baby, t.dreumes, t.peuter, t.kleuter,
    t.binnen_buiten, t.terras, t.water, t.ontbijt, t.lunch, t.diner, t.borrel, t.tip, t.maps_link, 'tip-ouder', true)
  returning id into nieuw;
  update public.tips set verwerkt = true, notitie = coalesce(notitie || ' · ', '') || 'Goedgekeurd' where id = p_tip;
  return nieuw;
end;
$$;
revoke execute on function public.keur_tip_goed(uuid, double precision, double precision, text) from public, anon;
grant execute on function public.keur_tip_goed(uuid, double precision, double precision, text) to authenticated;
