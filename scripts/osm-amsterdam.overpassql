[out:json][timeout:120];
area["boundary"="administrative"]["admin_level"="8"]["name"="Amsterdam"]->.a;
(
  nwr["tourism"="zoo"]["zoo"="petting_zoo"](area.a);
  nwr["leisure"="water_park"](area.a);
  nwr["leisure"="sports_centre"]["sport"~"swimming"](area.a);
  nwr["leisure"="swimming_pool"]["access"!~"private|customers|no"](area.a);
  nwr["amenity"="public_bath"](area.a);
  nwr["leisure"="playground"](area.a);
  nwr["leisure"="indoor_play"](area.a);
);
out tags center;
