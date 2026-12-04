"""Zet een OpenStreetMap-export (Overpass JSON) om naar Spotty-plekken.

Gebruik:
  1. Haal de data op met de query in osm-amsterdam.overpassql. Voor een andere regio:
     vervang "Amsterdam" in de query door de gemeentenaam (bijv. Utrecht, Houten).
       curl -s --data-urlencode data@scripts/osm-amsterdam.overpassql \
            https://overpass-api.de/api/interpreter -o /tmp/osm/osm.json
     Druk? Gebruik dan https://overpass.private.coffee/api/interpreter
  2. python3 -I scripts/osm_import.py /tmp/osm/osm.json amsterdam > /tmp/osm/plekken.json
     (tweede argument = regio-id uit de tabel regios; standaard amsterdam)
  3. Laad plekken.json in de tabel plekken (insert ... on conflict (osm_id) do nothing),
     zodat plekken die de beheerder al heeft aangepast niet worden overschreven.

Regels (zie PLAN.md en DATA-REGELS.md):
  - alleen plekken met een naam;
  - leeftijden per soort (zie LEEFTIJDEN); terras onbekend;
  - water ja bij zwembaden en waterspeelplekken, anders onbekend;
  - data valt onder de ODbL (bron: OpenStreetMap-bijdragers).
"""
import json
import math
import sys

# Namen die op een besloten plek wijzen (school, opvang): automatisch overslaan.
BESLOTEN = ("school", "kinderopvang", "kinderdagverblijf", "kdv", "bso", "opvang", "peuterspeelzaal",
            "zorg", "hotel", "camping", "voetbalkooi", "pannakooi", "trapveld")

# Handmatig beoordeeld (2026-12-04): geen openbare kinderplek, of dubbel.
UITSLUITEN = {
    "node/5088505201",   # Escape Factory
    "node/5996719360",   # Family Active Amsterdam
    "node/11626565728",  # Circus Kristal
    "way/465546734",     # schoolplein (privé)
    "way/868582314",     # voetbalkooi
    "way/1277891040",    # kinderopvang (privé)
    "way/1279196973",    # kinderopvang
    "way/1284487927",    # schoolplein
    "way/1286903015",    # kinderopvang
    "way/1287199079",    # kinderopvang
    "way/1387608077",    # schoolplein
    "way/1387608078",    # schoolplein
    "way/1460831276",    # 8-14 jaar, alleen klanten
    "way/1431813682",    # dubbel: Kinderboerderij Gliphoeve
    "node/2788448922",   # dubbel: Kinderboerderij Westerpark
    "node/13392544210",  # dubbel: De Mirandabad
    "node/13392544211",  # onderdeel van De Mirandabad
    "relation/17403754", # 'Rainproof', geen speeltuin
    "way/1112671321",    # onderdeel van Jeugdland
    "way/1112775735",    # onderdeel van Jeugdland
    # Utrecht en Houten
    "node/11379552520",  # Luna interactive floor
    "way/1500883577",    # 'bouwplaats', geen naam
    "way/142781517",     # 'klimtoestel', geen naam
    "way/86501955",      # Speelplaats De Kameleon (schoolplein)
    "node/5928636887",   # dubbel: Kinderboerderij Eilandstede
    "node/11964145847",  # zorginstelling, geen kinderboerderij
}

# Handmatige correcties per object
CORRECTIES = {
    "node/10566811605": {"soort": "binnenspeeltuin", "binnen_buiten": "binnen"},  # Candy Castle Speelparadijs
    "node/12051092400": {"soort": "binnenspeeltuin", "binnen_buiten": "binnen"},  # Jimmy's Speelparadijs
    "node/12269335654": {"soort": "binnenspeeltuin", "binnen_buiten": "binnen"},  # Playhood
    "node/12097603639": {"binnen_buiten": None},                                   # Kiddieland: onbekend
    "way/43266216":     {"binnen_buiten": "beide"},                                # De Mirandabad
    "way/57860608":     {"binnen_buiten": "beide"},                                # Sloterparkbad
    "node/9450045185":  {"binnen_buiten": "buiten"},                               # Amsterdeck Nieuwe Meer
    "way/26556794":     {"water": True},                                           # Waterspeeltuin
    "way/916477497":    {"water": True},                                           # Waterplein
    "way/620153627":    {"naam": "Jeugdland / Maakland"},
    "way/144446798":    {"naam": "Grijze Speeltuin"},
    "node/8203340893":  {"naam": "Speeltuin De Witte Boei"},
    # Utrecht en Houten
    "node/12288259589": {"soort": "restaurant-cafe", "binnen_buiten": "binnen"},  # Papa's Pannekoeken
    "way/1314385732":   {"binnen_buiten": "buiten"},                               # Spetterbadje
    "node/3041444076":  {"binnen_buiten": "buiten"},                               # De Kwakel (buitenbad)
    "way/266674003":    {"binnen_buiten": "buiten"},                               # Den Hommel (buitenbad)
    "node/3381143753":  {"binnen_buiten": "buiten"},                               # Krommerijn (buitenbad)
    "node/2767880127":  {"binnen_buiten": "beide"},                                # Fletiomare
    "way/72595410":     {"water": True},                                           # Waterspeelplaats La Bohèmedreef
    "way/947226820":    {"water": True},                                           # Waterspeeltuin
    "way/986143351":    {"naam": "Natuurlijke speeltuin"},
    "way/1175774030":   {"naam": "De Kinderhof"},
    "way/34869638":     {"naam": "Het Samenzijn plein"},
}


# Standaardleeftijden per soort; None = onbekend (DATA-REGELS.md sectie 6)
LEEFTIJDEN = {
    "speeltuin":       {"baby": None, "dreumes": True, "peuter": True, "kleuter": True},
    "binnenspeeltuin": {"baby": None, "dreumes": None, "peuter": True, "kleuter": True},
}
ALLE_FASES = {"baby": True, "dreumes": True, "peuter": True, "kleuter": True}


def soort_van(t):
    if t.get("zoo") == "petting_zoo":
        return "kinderboerderij"
    if t.get("leisure") == "indoor_play" or (t.get("leisure") == "playground" and t.get("indoor") == "yes"):
        return "binnenspeeltuin"
    if t.get("leisure") == "playground":
        return "speeltuin"
    if t.get("leisure") in ("water_park", "sports_centre", "swimming_pool") or t.get("amenity") == "public_bath":
        return "zwembad"
    return None


def binnen_buiten_van(soort, t):
    if soort in ("kinderboerderij", "speeltuin"):
        return "buiten"
    if soort == "binnenspeeltuin":
        return "binnen"
    if soort == "zwembad":
        return "buiten" if t.get("leisure") == "water_park" else "binnen"
    return None


def adres_van(t):
    straat = t.get("addr:street")
    if not straat:
        return None
    return f"{straat} {t.get('addr:housenumber', '')}".strip()[:200]


def main(pad, regio="amsterdam"):
    elementen = json.load(open(pad, encoding="utf-8"))["elements"]
    plekken = []
    for e in elementen:
        t = e.get("tags", {})
        osm_id = f"{e['type']}/{e['id']}"
        naam = (t.get("name") or "").strip().strip('"').strip()
        soort = soort_van(t)
        if not naam or not soort or osm_id in UITSLUITEN:
            continue
        if any(w in naam.lower() for w in BESLOTEN):
            continue
        if t.get("access") in ("private", "no"):
            continue
        punt = e.get("center") or {"lat": e.get("lat"), "lon": e.get("lon")}
        lat, lon = float(punt["lat"]), float(punt["lon"])
        if not (50.7 <= lat <= 53.6 and 3.3 <= lon <= 7.3):
            continue
        plek = {
            "osm_id": osm_id,
            "naam": naam[:120],
            "soort": soort,
            "regio": regio,
            "lat": round(lat, 7),
            "lon": round(lon, 7),
            "adres": adres_van(t),
            **LEEFTIJDEN.get(soort, ALLE_FASES),
            "binnen_buiten": binnen_buiten_van(soort, t),
            "terras": None,
            "water": True if soort == "zwembad" else None,
            "tip": None,
            "bron": "osm",
            "maps_link": None,
            "zichtbaar": True,
        }
        plek.update(CORRECTIES.get(osm_id, {}))
        plekken.append(plek)

    # Vangnet: zelfde naam en soort binnen 150 m = dubbel
    def afstand(a, b):
        dy = (a["lat"] - b["lat"]) * 111_000
        dx = (a["lon"] - b["lon"]) * 111_000 * math.cos(math.radians(a["lat"]))
        return math.hypot(dx, dy)

    uniek = []
    for p in plekken:
        if any(q["naam"].lower() == p["naam"].lower() and q["soort"] == p["soort"] and afstand(p, q) < 150 for q in uniek):
            continue
        uniek.append(p)

    json.dump(sorted(uniek, key=lambda p: (p["soort"], p["naam"])), sys.stdout, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1], *(sys.argv[2:3]))
