-- Standaardleeftijden voor OSM-plekken per soort (OSM zegt niets over leeftijd). Leeg = onbekend.
-- Alleen bron = osm; eigen plekken en tips blijven zoals ze zijn. Zie DATA-REGELS.md sectie 6.
update public.plekken set baby = null, dreumes = true, peuter = true, kleuter = true
  where bron = 'osm' and soort = 'speeltuin';
update public.plekken set baby = null, dreumes = null, peuter = true, kleuter = true
  where bron = 'osm' and soort = 'binnenspeeltuin';
update public.plekken set baby = true, dreumes = true, peuter = true, kleuter = true
  where bron = 'osm' and soort in ('kinderboerderij', 'zwembad', 'restaurant-cafe');
