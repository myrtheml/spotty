-- Borrel: kun je er (met kinderen) een drankje doen? Leeg = onbekend. Zie DATA-REGELS.md sectie 3.
alter table public.plekken add column borrel boolean;
alter table public.tips    add column borrel boolean;

-- Bezoekers mogen borrel invullen bij een tip (naast de bestaande inhoudsvelden)
grant insert (borrel) on public.tips to anon;
