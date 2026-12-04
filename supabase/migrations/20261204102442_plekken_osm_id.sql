-- Koppeling met OpenStreetMap, zodat een herhaalde import geen dubbele plekken maakt
alter table public.plekken
  add column osm_id text unique
    check (osm_id is null or (osm_id ~ '^(node|way|relation)/[0-9]{1,15}$' and bron = 'osm'));
comment on column public.plekken.osm_id is 'OpenStreetMap-object, bijv. way/26219780. Alleen bij bron = osm. Data onder ODbL.';
