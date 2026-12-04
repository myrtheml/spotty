# Spotty — Plan versie 1

Doel van versie 1: een jonge ouder opent op de telefoon een link, ziet de eigen locatie op de kaart van Amsterdam, zet filters aan en vindt een kindvriendelijke plek in de buurt, inclusief verborgen plekken rond het Erasmuspark.

## Onderdelen

| Onderdeel | Wat het is |
|---|---|
| `index.html` | Eén webpagina, mobiel eerst. Kaart (Leaflet + OpenStreetMap, geen API-sleutel), filters bovenin, eigen locatie, knop "Tip een plek". |
| `plekken.xlsx` | Bronlijst met eigen plekken. Jij noemt plekken in de chat, ik vul de Excel aan. |
| `plekken.js` | Het databestand dat de kaart leest, gegenereerd uit de Excel + OpenStreetMap. |
| Script: Excel naar JSON | Zet de Excel om. Coördinaten komen uit de Google Maps-link als die er is, anders uit het adres of herkenningspunt (via OpenStreetMap). Vindt het script een plek niet, dan vraag ik jou om een link of een preciezer adres. |
| Script: OpenStreetMap-import | Haalt eenmalig de grotere standaardlocaties in heel Amsterdam op: kinderboerderijen, zwembaden en grote speeltuinen. |
| Tally-formulier | "Tip een plek" voor ouders. Aanmeldingen komen in jouw mail. Na jouw review voeg ik ze toe aan de Excel. |
| GitHub Pages | Gratis livegang met een https-link die je kunt delen. |

**Velden per plek:** naam · soort (speeltuin / kinderboerderij / zwembad / restaurant-café / binnenspeeltuin / overig) · adres of herkenningspunt · leeftijdsfases (baby, dreumes, peuter, kleuter, elk ja/nee) · binnen / buiten / beide · terras (ja/nee) · iets met water (ja/nee) · tip van jou · bron (eigen / tip ouder / OSM) · Google Maps-link (optioneel; levert de exacte coördinaten en is het doel van de routeknop).

**Kaartje bij tikken op een pin:** icoon per soort, naam, ja/nee-iconen voor de ouderinformatie, jouw tip, en een knop "Route" die jouw Google Maps-link opent (of, zonder link, Google Maps op de coördinaten).

**Filters:** leeftijdsfase · binnen/buiten · terras/borrelen · iets met water. Met meerdere filters tegelijk zie je alleen plekken die aan álle aangezette filters voldoen.

## Bouwvolgorde (kleine verticale stappen, elke stap werkt en is te testen)

1. **Kaart met 3 plekken:** kaart op Amsterdam West, 3 voorbeeldplekken als pin, met een kaartje bij tikken en de routeknop.
2. **Live zetten:** GitHub-repository en GitHub Pages, zodat je de link op je telefoon opent.
3. **Mijn locatie:** blauwe stip op je eigen locatie. Zonder toestemming start de kaart op het centrum van Amsterdam.
4. **Eigen plekken:** Excel en het omzetscript. Jij noemt de plekken rond het Erasmuspark in de chat en ik vul ze in.
5. **Filters:** de vier filters, plus de melding "Geen plekken gevonden, probeer minder filters".
6. **Standaardlocaties:** OpenStreetMap-import van de grotere plekken in heel Amsterdam.
7. **Tip een plek:** jij maakt het Tally-formulier en ik zet de knop met jouw link in de app.

## Wat we bewust NIET bouwen in versie 1

- **Geen lijst:** alleen de kaart, ook geen sortering op afstand.
- **Geen foto's:** alleen iconen per soort plek.
- **Geen reviews, accounts of inloggen:** jouw tip per plek doet dit werk.
- **Geen Google-koppeling:** geen Google Maps-ondergrond, geen Google Places, geen API-sleutel, geen kosten. Later overstappen is een kleine wijziging.
- **Geen "afspraakje in het midden":** dat komt later op dezelfde kaart.
- **Geen events:** ook geen knop met "binnenkort".
- **Geen wijk-tabs:** "Mijn locatie" en zelf schuiven is genoeg.
- **Geen eigen visual identity:** vormgeving blijft neutraal tot de visual identity klaar is.
- **Geen live weer en geen openingstijden of timingfilter.**
- **Geen filter "afgesloten speeltuin".**
- **Geen beheerscherm of database:** reviewen doe je via je mail en de Excel.
- **Geen boeken of inschrijven bij locaties** (staat ook zo in de strategie).
- **Geen App Store-app:** het is een webpagina.

## Aannames ter bevestiging

- **OpenStreetMap-plekken** krijgen een standaardinvulling: binnen/buiten op basis van de soort plek (speeltuin en kinderboerderij buiten, binnenzwembad binnen), geschikt voor alle leeftijdsfases, en terras en water "onbekend". Bij een aangezet terras- of waterfilter verdwijnen ze dus, tot jij ze aanvult.
- **Jouw eigen plekken** zijn op de kaart herkenbaar aan een eigen kleur of een "Spotty-tip"-label, zodat de verborgen plekken opvallen.

## Lokaal testen

Open de app via **http://localhost:8000** (lokale webserver), niet als los bestand: OpenStreetMap blokkeert kaarttegels bij `file://`.

## Wat ik van jou nodig heb

- Bij stap 2: een GitHub-account (en inloggen via de terminal; dat begeleid ik).
- Bij stap 4: je plekken rond het Erasmuspark, in de chat.
- Bij stap 7: een Tally-account en de link naar je formulier.
