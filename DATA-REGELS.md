# Spotty — Data-regels

Lees dit vóór elke wijziging aan de database, de beveiliging of de manier waarop de app data leest of schrijft. Twijfel je of iets mag? Dan mag het niet, tot de beheerder het hier toevoegt.

Versie 0.1 — 2026-12-04 · Gebaseerd op STRATEGY.md, PLAN.md en de Security-basis in CLAUDE.md.

## 1. Uitgangspunten

- Spotty is een **openbare kaart zonder accounts**. Bezoekers loggen niet in.
- **Eén beheerder** (de eigenaar van Spotty) voegt plekken toe en past ze aan, via het Supabase-dashboard. Er is geen beheerscherm in de app.
- **De database dwingt af, niet het scherm.** Wat een bezoeker niet mag, moet Row Level Security (RLS) blokkeren, ook als iemand de app omzeilt en de API direct aanroept.
- **We bewaren geen persoonsgegevens** van bezoekers, ook niet hun locatie.

## 2. Rollen en wat ze mogen

| Rol | Wie | Mag | Mag niet |
|---|---|---|---|
| **Bezoeker** (`anon`) | Iedereen die de app opent | Plekken lezen waar `zichtbaar = true` | Iets toevoegen, wijzigen of verwijderen; verborgen plekken zien |
| **Tipgever** (`anon`, vanaf de stap "Tip een plek") | Ouder die een plek tipt | Eén nieuwe tip insturen | Tips lezen, wijzigen of verwijderen; een tip direct zichtbaar maken |
| **Ingelogde gebruiker** (`authenticated`) | Bestaat niet in Spotty | Niets | Alles. Deze rol krijgt nergens rechten. |
| **Beheerder** | Eigenaar, via het Supabase-dashboard | Alles | — |

- **Openbare sign-up staat uit.** Er komen geen accounts.
- Geef nooit rechten aan `authenticated` in de veronderstelling dat dat "de beheerder" is. Ingelogd zijn is geen toestemming.

## 3. Tabellen

### `regios`

Spotty begint in Amsterdam en moet later kunnen uitbreiden naar andere steden. Een nieuwe regio voegt de beheerder toe als rij in deze tabel, zonder dat de database of de app herbouwd hoeft te worden.

| Veld | Type | Regel |
|---|---|---|
| `id` | korte code | Bijvoorbeeld `amsterdam`, `utrecht`; kleine letters, cijfers en streepjes |
| `naam` | tekst | Verplicht, bijvoorbeeld "Amsterdam" |
| `centrum_lat`, `centrum_lon` | getal | Waar de kaart start als de locatie onbekend is |
| `actief` | ja/nee | Alleen actieve regio's zijn zichtbaar in de app. Standaard **nee**. |

Actief: `amsterdam`, `utrecht` en `houten` (sinds 2026-12-04). De app toont deze lijst als regiokiezer in de kop; een nieuwe actieve rij verschijnt daar vanzelf.

RLS: bezoekers mogen alleen `select` waar `actief = true`. Er zijn geen insert-, update- of delete-policies.

### `plekken`

| Veld | Type | Regel |
|---|---|---|
| `id` | uuid | Automatisch |
| `naam` | tekst | Verplicht, 1–120 tekens |
| `soort` | keuzelijst | `speeltuin`, `kinderboerderij`, `zwembad`, `restaurant-cafe`, `binnenspeeltuin`, `overig` |
| `regio` | verwijzing | Verplicht; moet bestaan in `regios` |
| `lat`, `lon` | getal | Verplicht; binnen Nederland (lat 50,7–53,6 · lon 3,3–7,3). Ruim genoeg voor elke toekomstige regio, maar vangt tikfouten en omgedraaide coördinaten af. |
| `adres` | tekst | Optioneel, max 200 tekens |
| `baby`, `dreumes`, `peuter`, `kleuter` | ja/nee/onbekend | Leeg = onbekend |
| `binnen_buiten` | keuzelijst | `binnen`, `buiten`, `beide` of leeg (onbekend) |
| `terras`, `water` | ja/nee/onbekend | Leeg = onbekend |
| `ontbijt`, `lunch`, `diner`, `borrel` | ja/nee/onbekend | Of je er voor die maaltijd of een borrel terecht kunt. Leeg = onbekend |
| `tip` | tekst | Optioneel, max 500 tekens |
| `bron` | keuzelijst | `eigen`, `tip-ouder`, `osm` |
| `maps_link` | tekst | Optioneel; **alleen `https://`-links** naar Google Maps (`maps.app.goo.gl`, `goo.gl/maps`, `google.com/maps`, `maps.google.com`) |
| `osm_id` | tekst | Alleen bij `bron = osm`: het OpenStreetMap-object (bijv. `way/26219780`). Uniek, zodat een herhaalde import geen dubbele plekken maakt. |
| `zichtbaar` | ja/nee | Standaard **nee**. Pas na controle door de beheerder op ja. |
| `aangemaakt_op`, `bijgewerkt_op` | tijdstip | Automatisch |

RLS: bezoekers mogen alleen `select` waar `zichtbaar = true` **én** de regio actief is. Zo verdwijnen alle plekken van een regio in één keer als de beheerder die regio op niet-actief zet. Er zijn geen insert-, update- of delete-policies.

### `tips` (formulier "Spot toevoegen" in het filterpaneel)

- Ouders doorlopen een stappenplan met dezelfde vragen als de filters (soort, leeftijd, binnen/buiten, terras, water, eten en borrel), zodat een tip direct filterbaar is als hij een plek wordt.
- Velden: dezelfde inhoudsvelden als `plekken`, behalve coördinaten, regio en bron. Verplicht: naam, soort, en een adres **of** een Google Maps-link.
- Beheervelden: `verwerkt` (standaard nee), `notitie`, `ingestuurd_op`. Bezoekers kunnen die **niet** invullen (rechten per kolom).
- RLS en rechten: bezoekers (`anon`) mogen alleen `insert`, en alleen in de inhoudsvelden. Er zijn geen select-, update- of delete-rechten.
- **Geen naam, e-mail of telefoonnummer** van de tipgever. Willen we later contact kunnen opnemen, dan passen we eerst deze regels aan (privacy).
- Een tip wordt nooit automatisch een plek. De beheerder neemt hem over in `plekken` (met coördinaten en `bron = tip-ouder`) en zet de tip op `verwerkt`.
- Tegen spam: lengtelimieten in de database en een onzichtbaar lokveld in het formulier. Komen er veel spamtips, dan voegen we een limiet per tijdseenheid of een captcha toe.

## 4. Invoer en weergave

- **Database:** keuzelijsten, lengtes, bereiken en het `https://`-patroon worden met constraints in de database vastgelegd, niet alleen in de app.
- **App:** alle tekst uit de database wordt ge-escaped voordat hij op het scherm komt. Links gebruikt de app alleen als ze met `https://` beginnen. Coördinaten worden altijd als getal behandeld.
- **Formulier (tips):** de app controleert vooraf voor de gebruiksvriendelijkheid, maar de database is de echte poortwachter.

## 5. Sleutels

- In de app staat alleen de **publishable key** (voorheen *anon key*). Die is bedoeld voor de frontend; de bescherming zit in RLS.
- De **secret key / service_role key** komt nooit in de app, in git of in de chat. Als hij ooit lokaal nodig is (bijvoorbeeld voor een importscript), staat hij in een `.env` die in `.gitignore` staat.
- Spotty heeft een eigen Supabase-project met eigen sleutels. Sleutels van andere projecten worden niet gedeeld.
- De **Spend Cap** staat aan.

## 6. Data van anderen

- **OpenStreetMap:** mag worden opgeslagen en getoond, met bronvermelding "© OpenStreetMap-bijdragers" (ODbL), zowel onder de kaart als op het kaartje van een OSM-plek. Plekken met `bron = osm` blijven onder de ODbL vallen, ook als de beheerder ze aanvult.
  - Import: `scripts/osm_import.py` (zie de uitleg bovenin dat bestand). Een herhaalde import slaat bestaande `osm_id`'s over en overschrijft dus nooit aanpassingen van de beheerder.
  - Standaardwaarden voor OSM-plekken: alle leeftijdsfases ja, terras onbekend, water ja bij zwembaden en anders onbekend, direct zichtbaar.
- **Google (Places / Maps):** gegevens uit Google worden **niet** permanent in onze database opgeslagen, behalve wat Google toestaat (zoals de place-ID). Gaan we Google gebruiken voor de standaardlocaties, dan leggen we eerst hier vast hoe.
- Een Google Maps-*link* per plek mag wel. Die verwijst alleen naar Google en bevat geen gekopieerde data.

## 7. Werkwijze bij wijzigingen

1. Lees dit bestand.
2. Wijzig de database alleen via een **migratie** (vastgelegd, herhaalbaar), niet met losse SQL.
3. Controleer na elke wijziging:
   - [ ] Staat RLS aan op elke tabel?
   - [ ] Kan `anon` alleen wat in sectie 2 staat, en `authenticated` niets?
   - [ ] Zijn er geen oude, te ruime policies blijven staan?
   - [ ] Geeft de Supabase-beveiligingsscan (Security Advisor) geen nieuwe waarschuwingen?
   - [ ] Staat er geen geheime sleutel in de code of de git-historie?
4. Wijkt een wijziging af van deze regels? Pas dan eerst dit bestand aan, met akkoord van de beheerder.

## 8. Open punten

- Uitbreiden naar een regio buiten Nederland? Dan de coördinatengrens in `plekken` verruimen (via een migratie).

- Wil de beheerder ooit contact met tipgevers? Nu niet; dan eerst sectie 3 aanpassen.
- Komen er later accounts voor ouders (bijvoorbeeld reviews)? Dan een nieuwe versie van dit document, met rollen en policies per account.
- Hoe gebruiken we Google voor de standaardlocaties (stap 6)? Zie sectie 6.
