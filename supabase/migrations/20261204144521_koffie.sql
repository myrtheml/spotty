-- Koffie: kun je er (met kinderen) koffie drinken? Leeg = onbekend. Zie DATA-REGELS.md sectie 3.
alter table public.plekken add column koffie boolean;
alter table public.tips    add column koffie boolean;

-- Bezoekers mogen koffie invullen bij een tip; beheerder mag koffie toevoegen en wijzigen
grant insert (koffie) on public.tips to anon;
grant insert (koffie) on public.plekken to authenticated;
grant update (koffie) on public.plekken to authenticated;

-- Startwaarde: horeca en cafés schenken koffie
update public.plekken set koffie = true where soort = 'restaurant-cafe';
