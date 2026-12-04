"use strict";

// ---- Supabase ----
// De publishable key is bedoeld voor de frontend: hij geeft alleen de rechten
// die Row Level Security toestaat (zie DATA-REGELS.md). Zet hier NOOIT de secret key.
const SUPABASE_URL = "https://whbevpxjdjvuorvfqxqu.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_9F05nH46Ar53Uh9tpl4tow_EVPe0Pw3";

// Lijniconen: 24 px grid, lijn 1,75 px, ronde uiteinden
const svg = (pad) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pad}</svg>`;

// Soorten zoals ze in de database staan, met label en icoon
const SOORTEN = {
  // Minimale lijniconen (24 px grid, lijn 1,75 px). Pinkleur per type plek (app-mockup):
  // olijf = buiten & natuur, luchtblauw = water, vanille = binnen & eten. Spotty-tips: bessenrood.
  "speeltuin":       { label: "Speeltuin",       kleur: "olijf", icoon: svg('<path d="M5 20V6M9 20V6M5 10h4M5 14h4M9 6c4 0 5 5 7 9s2.5 5 4 5"/>') },
  "kinderboerderij": { label: "Kinderboerderij", kleur: "olijf", icoon: svg('<path d="M7.2 8.2 6 4.5l3.6 1.8M16.8 8.2 18 4.5l-3.6 1.8"/><circle cx="12" cy="13" r="7"/><ellipse cx="12" cy="15.5" rx="3" ry="2"/><path d="M11 15.5h0M13 15.5h0M9.2 11.2h0M14.8 11.2h0"/>') },
  "zwembad":         { label: "Zwembad",         kleur: "lucht", icoon: svg('<path d="M3 10c2 0 2.5-2 4.5-2s2.5 2 4.5 2 2.5-2 4.5-2 2.5 2 4.5 2M3 16c2 0 2.5-2 4.5-2s2.5 2 4.5 2 2.5-2 4.5-2 2.5 2 4.5 2"/>') },
  "restaurant-cafe": { label: "Restaurant-café", kleur: "vanille", icoon: svg('<path d="M5 9h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.5h1.5a2 2 0 0 1 0 4H16"/>') },
  "binnenspeeltuin": { label: "Binnenspeeltuin", kleur: "vanille", icoon: svg('<path d="M4 20V7h3v3h3V7h4v3h3V7h3v13z"/><path d="M10 20v-3.5a2 2 0 0 1 4 0V20"/>') },
  "overig":          { label: "Overig",          kleur: "vanille", icoon: svg('<circle cx="12" cy="12" r="3"/>') }
};
const soortVoor = (soort) => SOORTEN[soort] || SOORTEN["overig"];

const INFO = {
  leeftijd: svg('<circle cx="12" cy="6" r="2.5"/><path d="M8 21v-5l-2-3 3-3h6l3 3-2 3v5"/>'),
  binnen:   svg('<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  buiten:   svg('<path d="M12 21v-6"/><path d="M12 3 6 13h12z"/>'),
  terras:   svg('<path d="M3 10h18L12 4z"/><path d="M12 10v11M8 21h8"/>'),
  water:    svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
  koffie:   svg('<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M9 3.5c0 1-1 1.5-1 2.5M12.5 3.5c0 1-1 1.5-1 2.5"/>'),
  borrel:   svg('<path d="M8 3h8l-.4 5a3.6 3.6 0 0 1-7.2 0z"/><path d="M12 11.6V20M8.5 20h7"/>'),
  eten:     svg('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2.5 1.5-3.5 4-3.5 7.5V13H17"/>'),
  route:    svg('<path d="M7 17 17 7M9 7h8v8"/>')
};
const FASES = [["baby", "Baby"], ["dreumes", "Dreumes"], ["peuter", "Peuter"], ["kleuter", "Kleuter"]];
const MAALTIJDEN = [["ontbijt", "Ontbijt"], ["lunch", "Lunch"], ["diner", "Diner"], ["koffie", "Koffie"], ["borrel", "Borrel"]];
const BINNEN_BUITEN = { binnen: "Binnen", buiten: "Buiten", beide: "Binnen en buiten" };

// ---- Kaart ----
// Start op het centrum van de gekozen regio (standaard Amsterdam); met toestemming springt hij naar jouw locatie
const kaart = L.map("kaart", { zoomControl: false }).setView([52.3728, 4.8936], 14);
L.control.zoom({ position: "bottomright", zoomInTitle: "Inzoomen", zoomOutTitle: "Uitzoomen" }).addTo(kaart);
// Kaarttegels van OpenStreetMap. Open deze pagina via een webadres
// (lokaal: http://localhost:8000, online: Netlify), niet als los bestand (file://).
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: 'Kaart en plekken &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers'
}).addTo(kaart);

// ---- Meldingen ----
const meldingEl = document.getElementById("melding");
let meldingTimer;
function melding(tekst, duur = 5000) {
  meldingEl.textContent = tekst;
  meldingEl.hidden = false;
  clearTimeout(meldingTimer);
  meldingTimer = setTimeout(() => { meldingEl.hidden = true; }, duur);
}

// ---- Veilig tonen ----
function escape(tekst) {
  const d = document.createElement("div");
  d.textContent = tekst ?? "";
  return d.innerHTML;
}

// Alleen https-links; al het andere (javascript:, http:, rommel) wordt genegeerd
function veiligeLink(waarde) {
  try {
    const url = new URL(waarde);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function routeLink(p) {
  return veiligeLink(p.maps_link)
    || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.lat + "," + p.lon)}`;
}

// ---- Kaartje bij een pin ----
function kaartje(p) {
  const soort = soortVoor(p.soort);
  const fases = FASES.filter(([k]) => p[k] === true).map(([, n]) => n).join(", ") || "Onbekend";
  const jaNee = (v) => v === true ? "ja" : v === false ? '<span class="nee">nee</span>' : '<span class="nee">onbekend</span>';
  const plek = BINNEN_BUITEN[p.binnen_buiten] || '<span class="nee">Onbekend</span>';
  const eten = (p) => {
    const ja = MAALTIJDEN.filter(([k]) => p[k] === true).map(([, n]) => n.toLowerCase());
    if (ja.length) return ja.join(", ");
    return MAALTIJDEN.every(([k]) => p[k] === false) ? '<span class="nee">nee</span>' : '<span class="nee">onbekend</span>';
  };
  return `
    <div class="kaartje">
      ${p.bron === "eigen" ? '<div class="label-tip">Spotty-tip</div>' : ""}
      <h2>${escape(p.naam)}</h2>
      <div class="soort">${soort.icoon}<span>${escape(soort.label)}</span></div>
      <ul class="info">
        <li>${INFO.leeftijd}<span>${fases}</span></li>
        <li>${p.binnen_buiten === "binnen" ? INFO.binnen : INFO.buiten}<span>${plek}</span></li>
        <li>${INFO.terras}<span>Terras: ${jaNee(p.terras)}</span></li>
        <li>${INFO.water}<span>Iets met water: ${jaNee(p.water)}</span></li>
        <li>${p.borrel === true && !["ontbijt", "lunch", "diner"].some((k) => p[k] === true) ? INFO.borrel : INFO.eten}<span>Eten en drinken: ${eten(p)}</span></li>
      </ul>
      ${p.tip ? `<div class="tip"><b>Tip</b>${escape(p.tip)}</div>` : ""}
      ${p.bron === "osm" ? '<p class="bron">Bron: OpenStreetMap-bijdragers</p>' : ""}
      <a class="route" href="${escape(routeLink(p))}" target="_blank" rel="noopener noreferrer">Route ${INFO.route}</a>
    </div>`;
}

const plekkenLaag = L.layerGroup().addTo(kaart);

// Pin in de vorm van het logo (de spot-pin), met het categorie-icoon in de kop
const PIN_VORM = "M20 3C10.6 3 4 10.1 4 19c0 7.5 7.1 15 13.8 21a3.3 3.3 0 0 0 4.4 0C28.9 34 36 26.5 36 19c0-8.9-6.6-16-16-16Z";
function pinHtml(p) {
  const soort = soortVoor(p.soort);
  const kleur = p.bron === "eigen" ? "bessen" : soort.kleur;
  const pad = soort.icoon.slice(soort.icoon.indexOf(">") + 1, soort.icoon.lastIndexOf("</svg>"));
  return `<div class="pin-vlak"><svg class="pin pin-${kleur}" viewBox="0 0 40 44" aria-hidden="true">
    <path class="pin-vorm" d="${PIN_VORM}"/>
    <g class="pin-icoon" transform="translate(11 10) scale(.75)" fill="none" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${pad}</g>
  </svg></div>`;
}
let allePlekken = []; // { plek, marker }

function maakMarker(p) {
  const lat = Number(p.lat), lon = Number(p.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null; // kapotte coördinaten overslaan
  const icoon = L.divIcon({
    className: "",
    html: pinHtml(p),
    iconSize: [44, 46],
    iconAnchor: [22, 44],
    popupAnchor: [0, -38]
  });
  const marker = L.marker([lat, lon], { icon: icoon, title: String(p.naam ?? ""), alt: String(p.naam ?? "") })
    .bindPopup(kaartje({ ...p, lat, lon }));
  // Selectie = extra ring rond de pin
  marker.on("popupopen", () => marker.getElement()?.querySelector(".pin")?.classList.add("actief"));
  marker.on("popupclose", () => marker.getElement()?.querySelector(".pin")?.classList.remove("actief"));
  return marker;
}

// ---- Plekken ophalen uit Supabase ----
// RLS zorgt dat alleen zichtbare plekken in actieve regio's terugkomen.
const VELDEN = "id,naam,soort,regio,adres,lat,lon,baby,dreumes,peuter,kleuter,binnen_buiten,terras,water,ontbijt,lunch,diner,koffie,borrel,tip,bron,maps_link";

async function laadPlekken() {
  try {
    const antwoord = await fetch(`${SUPABASE_URL}/rest/v1/plekken?select=${VELDEN}`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY }
    });
    if (!antwoord.ok) throw new Error(`HTTP ${antwoord.status}`);
    const plekken = await antwoord.json();
    allePlekken = plekken.map((plek) => ({ plek, marker: maakMarker(plek) })).filter((x) => x.marker);
    pasFiltersToe();
  } catch (fout) {
    console.error("Plekken laden mislukt:", fout);
    melding("De plekken konden niet worden geladen. Probeer het zo nog eens.", 8000);
  }
}

// ---- Regio's ----
// De lijst komt uit de tabel regios (RLS: alleen actieve). Een nieuwe stad = een nieuwe rij, geen nieuwe code.
const regioKiezer = document.getElementById("regio-kiezer");
const GEKOZEN_REGIO = "spotty-regio";
const regioNaam = () => regioKiezer.selectedOptions[0]?.textContent || "Amsterdam";
function naarRegio(optie) {
  const lat = Number(optie.dataset.lat), lon = Number(optie.dataset.lon);
  if (Number.isFinite(lat) && Number.isFinite(lon)) kaart.setView([lat, lon], 14);
}
async function laadRegios() {
  let bewaard = null;
  try { bewaard = localStorage.getItem(GEKOZEN_REGIO); } catch { /* privé-modus */ }
  try {
    const antwoord = await fetch(`${SUPABASE_URL}/rest/v1/regios?select=id,naam,centrum_lat,centrum_lon&order=naam`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY }
    });
    if (!antwoord.ok) throw new Error(`HTTP ${antwoord.status}`);
    const regios = await antwoord.json();
    if (regios.length) {
      regioKiezer.replaceChildren(...regios.map((r) => {
        const optie = new Option(r.naam, r.id);
        optie.dataset.lat = r.centrum_lat;
        optie.dataset.lon = r.centrum_lon;
        return optie;
      }));
    }
  } catch (fout) {
    console.error("Regio's laden mislukt:", fout);
  }
  regioKiezer.value = [...regioKiezer.options].some((o) => o.value === bewaard) ? bewaard : "amsterdam";
  if (regioKiezer.value === bewaard && !mijnPositie) naarRegio(regioKiezer.selectedOptions[0]);
}
regioKiezer.addEventListener("change", () => {
  try { localStorage.setItem(GEKOZEN_REGIO, regioKiezer.value); } catch { /* privé-modus */ }
  naarRegio(regioKiezer.selectedOptions[0]);
});

// ---- Filters ----
// Een plek moet aan ÁLLE aangezette filters voldoen (PLAN.md).
// "Onbekend" telt niet als ja: zo'n plek verdwijnt bij een aangezet filter.
const soortOptie = (id, label) => ({ id, label, icoon: SOORTEN[id].icoon, test: (p) => p.soort === id });
const FILTERS = [
  // Soort plek: meerdere kiezen = al die soorten tonen (of-of). Overige groepen: alles moet kloppen.
  { groep: "Soort plek", ofOf: true, opties: [
    soortOptie("speeltuin", "Speeltuin"),
    soortOptie("restaurant-cafe", "Horeca en café"),
    soortOptie("kinderboerderij", "Kinderboerderij"),
    soortOptie("zwembad", "Zwembad"),
    soortOptie("binnenspeeltuin", "Binnenspeeltuin")
  ]},
  { groep: "Leeftijd", opties: [
    { id: "baby", label: "Baby", test: (p) => p.baby === true },
    { id: "dreumes", label: "Dreumes", test: (p) => p.dreumes === true },
    { id: "peuter", label: "Peuter", test: (p) => p.peuter === true },
    { id: "kleuter", label: "Kleuter", test: (p) => p.kleuter === true }
  ]},
  { groep: "Binnen of buiten", opties: [
    { id: "binnen", label: "Binnen", icoon: INFO.binnen, test: (p) => p.binnen_buiten === "binnen" || p.binnen_buiten === "beide" },
    { id: "buiten", label: "Buiten", icoon: INFO.buiten, test: (p) => p.binnen_buiten === "buiten" || p.binnen_buiten === "beide" }
  ]},
  { groep: "Voor jou en je kind", opties: [
    { id: "terras", label: "Terras", icoon: INFO.terras, test: (p) => p.terras === true },
    { id: "water", label: "Iets met water", icoon: INFO.water, test: (p) => p.water === true }
  ]},
  { groep: "Eten en drinken", opties: [
    { id: "ontbijt", label: "Ontbijt", test: (p) => p.ontbijt === true },
    { id: "lunch", label: "Lunch", test: (p) => p.lunch === true },
    { id: "diner", label: "Diner", test: (p) => p.diner === true },
    { id: "koffie", label: "Koffie", icoon: INFO.koffie, test: (p) => p.koffie === true },
    { id: "borrel", label: "Borrelen", icoon: INFO.borrel, test: (p) => p.borrel === true }
  ]}
];
const aan = new Set();

const filterPaneel = document.getElementById("filter-paneel");
const filterGroepen = document.getElementById("filter-groepen");
const filterTeller = document.getElementById("filter-teller");
const toonKnop = document.getElementById("toon-plekken");

function bouwFilterPaneel() {
  filterGroepen.innerHTML = FILTERS.map((g, i) => `
    <fieldset class="groep">
      <legend>${escape(g.groep)}</legend>
      <div class="chips">
        ${g.opties.map((o) => `<button type="button" class="chip" data-filter="${o.id}" aria-pressed="false">${o.icoon || ""}${escape(o.label)}</button>`).join("")}
      </div>
    </fieldset>`).join("");
  filterGroepen.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-filter]");
    if (!chip) return;
    const id = chip.dataset.filter;
    aan.has(id) ? aan.delete(id) : aan.add(id);
    chip.setAttribute("aria-pressed", String(aan.has(id)));
    pasFiltersToe();
  });
}

function voldoet(p) {
  return FILTERS.every((g) => {
    const gekozen = g.opties.filter((o) => aan.has(o.id));
    if (!gekozen.length) return true;
    return g.ofOf ? gekozen.some((o) => o.test(p)) : gekozen.every((o) => o.test(p));
  });
}

function pasFiltersToe() {
  let zichtbaar = 0;
  for (const { plek, marker } of allePlekken) {
    if (voldoet(plek)) {
      zichtbaar++;
      if (!plekkenLaag.hasLayer(marker)) plekkenLaag.addLayer(marker);
    } else if (plekkenLaag.hasLayer(marker)) {
      plekkenLaag.removeLayer(marker);
    }
  }
  filterTeller.textContent = aan.size;
  filterTeller.hidden = aan.size === 0;
  document.getElementById("open-filters").setAttribute("aria-label", aan.size ? `Filters, ${aan.size} aan` : "Filters");
  toonKnop.textContent = zichtbaar === 1 ? "Toon 1 plek" : `Toon ${zichtbaar} plekken`;
  toonKnop.disabled = zichtbaar === 0;
  return zichtbaar;
}

document.getElementById("open-filters").addEventListener("click", () => filterPaneel.showModal());
document.getElementById("wis-filters").addEventListener("click", () => wisFilters());
toonKnop.addEventListener("click", () => filterPaneel.close());
const leegEl = document.getElementById("leeg");
function wisFilters() {
  aan.clear();
  filterGroepen.querySelectorAll("[data-filter]").forEach((c) => c.setAttribute("aria-pressed", "false"));
  pasFiltersToe();
}
filterPaneel.addEventListener("close", () => {
  leegEl.hidden = !(allePlekken.length && pasFiltersToe() === 0);
});
filterPaneel.addEventListener("toggle", () => { if (filterPaneel.open) leegEl.hidden = true; });
document.getElementById("leeg-wis").addEventListener("click", () => { wisFilters(); leegEl.hidden = true; });

// Sluitknoppen en tikken op de achtergrond sluiten een paneel
for (const paneel of document.querySelectorAll("dialog.paneel")) {
  paneel.querySelector("[data-sluit]")?.addEventListener("click", () => paneel.close());
  paneel.addEventListener("click", (e) => { if (e.target === paneel) paneel.close(); });
}

// ---- Spot toevoegen (stappenplan voor ouders) ----
// De vragen zijn dezelfde als de filters, zodat elke tip direct filterbaar is.
// Tips komen in de tabel "tips" en zijn pas zichtbaar na goedkeuring (DATA-REGELS.md).
const tipPaneel = document.getElementById("tip-paneel");
const tipForm = document.getElementById("tip-formulier");
const tipStappen = [...tipForm.querySelectorAll(".stap")];
const tipFout = document.getElementById("tip-fout");
const tipTerug = document.getElementById("tip-terug");
const tipVerder = document.getElementById("tip-verder");
const tipVoet = document.getElementById("tip-voet");
let tipStap = 0;

document.getElementById("tip-soorten").innerHTML = Object.entries(SOORTEN).map(([waarde, s]) =>
  `<label class="chip"><input type="radio" name="soort" value="${waarde}">${s.icoon}${escape(s.label)}</label>`).join("");

const tipTekst = document.getElementById("tip-tekst");
tipTekst.addEventListener("input", () => {
  document.getElementById("tip-teller").textContent = `${tipTekst.value.length} / 500`;
});

// "Geen eten" sluit ontbijt/lunch/diner uit en andersom
tipForm.addEventListener("change", (e) => {
  if (e.target.name === "geen_eten" && e.target.checked) MAALTIJDEN.forEach(([k]) => { tipForm.elements[k].checked = false; });
  if (MAALTIJDEN.some(([k]) => k === e.target.name) && e.target.checked) tipForm.elements.geen_eten.checked = false;
});

function toonTipStap(i) {
  tipStap = i;
  tipStappen.forEach((s, n) => { s.hidden = n !== i; });
  document.getElementById("tip-voortgang").textContent = `Stap ${i + 1} van ${tipStappen.length}`;
  document.getElementById("tip-balk").style.width = `${((i + 1) / tipStappen.length) * 100}%`;
  tipTerug.style.visibility = i === 0 ? "hidden" : "visible";
  tipVerder.textContent = i === tipStappen.length - 1 ? "Versturen" : "Volgende";
  tipFout.textContent = "";
  tipStappen[i].querySelector("input, textarea")?.focus({ preventScroll: true });
}

// "Spot toevoegen" staat in de kop
document.getElementById("open-tip").addEventListener("click", () => openTip());

function openTip() {
  tipForm.reset();
  tipTekst.dispatchEvent(new Event("input"));
  tipStappen.forEach((s) => s.querySelectorAll("input,textarea").forEach((el) => el.disabled = false));
  document.getElementById("tip-bedankt").hidden = true;
  document.getElementById("tip-voortgang").hidden = false;
  tipForm.querySelector(".balk").hidden = false;
  tipVoet.hidden = false;
  tipVerder.disabled = false;
  tipPaneel.showModal();
  toonTipStap(0);
}

const GOOGLE_MAPS_LINK = /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(www\.)?google\.(com|nl)\/maps([/?]|$)|maps\.google\.(com|nl)([/?]|$))[^\s<>"'`]*$/;

function controleerStap(i) {
  const f = tipForm.elements;
  if (i === 0) {
    if (!f.naam.value.trim()) return "Vul de naam van de plek in.";
    if (!tipForm.querySelector('input[name="soort"]:checked')) return "Kies wat voor plek het is.";
  }
  if (i === 1) {
    const adres = f.adres.value.trim(), link = f.maps_link.value.trim();
    if (!adres && !link) return "Vul een adres of een Google Maps-link in.";
    if (link && !GOOGLE_MAPS_LINK.test(link)) return "Dit lijkt geen Google Maps-link. Kopieer de link via Delen in Google Maps, of laat het veld leeg.";
  }
  return "";
}

// Ja/nee/weet-niet uit het formulier halen; niets aangevinkt in een groep = onbekend (null)
function groepWaarden(namen) {
  const gekozen = namen.filter((n) => tipForm.elements[n].checked);
  return Object.fromEntries(namen.map((n) => [n, gekozen.length ? tipForm.elements[n].checked : null]));
}
const keuze = (naam) => {
  const v = tipForm.querySelector(`input[name="${naam}"]:checked`)?.value ?? "";
  return v === "" ? null : v;
};
const jaNeeKeuze = (naam) => { const v = keuze(naam); return v === null ? null : v === "true"; };

function tipGegevens() {
  const f = tipForm.elements;
  const eten = f.geen_eten.checked
    ? { ontbijt: false, lunch: false, diner: false, koffie: false, borrel: false }
    : groepWaarden(["ontbijt", "lunch", "diner", "koffie", "borrel"]);
  return {
    naam: f.naam.value.trim(),
    soort: keuze("soort"),
    adres: f.adres.value.trim() || null,
    maps_link: f.maps_link.value.trim() || null,
    ...groepWaarden(["baby", "dreumes", "peuter", "kleuter"]),
    binnen_buiten: keuze("binnen_buiten"),
    terras: jaNeeKeuze("terras"),
    water: jaNeeKeuze("water"),
    ...eten,
    tip: f.tip.value.trim() || null
  };
}

async function verstuurTip() {
  // Spambot heeft het onzichtbare veld ingevuld: doe alsof het gelukt is
  if (tipForm.elements.website.value) return toonBedankt();
  tipVerder.disabled = true;
  tipVerder.textContent = "Versturen…";
  try {
    const antwoord = await fetch(`${SUPABASE_URL}/rest/v1/tips`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(tipGegevens())
    });
    if (!antwoord.ok) throw new Error(`HTTP ${antwoord.status}`);
    toonBedankt();
  } catch (fout) {
    console.error("Tip versturen mislukt:", fout);
    tipFout.textContent = "Versturen lukte niet. Controleer je gegevens en probeer het nog eens.";
    tipVerder.disabled = false;
    tipVerder.textContent = "Versturen";
  }
}

function toonBedankt() {
  tipStappen.forEach((s) => { s.hidden = true; });
  document.getElementById("tip-voortgang").hidden = true;
  tipForm.querySelector(".balk").hidden = true;
  document.getElementById("tip-bedankt").hidden = false;
  tipVoet.hidden = true;
}

tipVerder.addEventListener("click", () => {
  const fout = controleerStap(tipStap);
  if (fout) { tipFout.textContent = fout; return; }
  if (tipStap < tipStappen.length - 1) toonTipStap(tipStap + 1);
  else verstuurTip();
});
tipTerug.addEventListener("click", () => { if (tipStap > 0) toonTipStap(tipStap - 1); });
tipForm.addEventListener("submit", (e) => { e.preventDefault(); tipVerder.click(); });
tipForm.querySelector("[data-sluit-tip]").addEventListener("click", () => tipPaneel.close());

bouwFilterPaneel();
laadPlekken();

// ---- Mijn locatie ----
let mijnPositie = null;   // [lat, lon] zodra bekend
let mijnStip = null;
let mijnCirkel = null;
let wachtOpCentreren = true; // eerste keer: kaart naar jou toe

const LocatieKnop = L.Control.extend({
  options: { position: "bottomright" },
  onAdd() {
    const knop = L.DomUtil.create("button", "knop-locatie");
    knop.type = "button";
    knop.title = "Mijn locatie";
    knop.setAttribute("aria-label", "Toon mijn locatie");
    knop.innerHTML = svg('<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="8"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>');
    L.DomEvent.disableClickPropagation(knop);
    L.DomEvent.on(knop, "click", () => {
      if (mijnPositie) {
        kaart.setView(mijnPositie, Math.max(kaart.getZoom(), 15));
      } else {
        wachtOpCentreren = true;
        startLocatie();
      }
    });
    this.knop = knop;
    return knop;
  }
});
const locatieKnop = new LocatieKnop().addTo(kaart);

function opPositie(pos) {
  const { latitude, longitude, accuracy } = pos.coords;
  mijnPositie = [latitude, longitude];
  locatieKnop.knop.classList.remove("zoekt");
  if (!mijnStip) {
    mijnCirkel = L.circle(mijnPositie, {
      radius: accuracy, stroke: false, fillColor: "#abc5d2", fillOpacity: .35, interactive: false
    }).addTo(kaart);
    mijnStip = L.marker(mijnPositie, {
      icon: L.divIcon({ className: "", html: '<div class="mijn-stip"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
      keyboard: false, interactive: false, zIndexOffset: 1000
    }).addTo(kaart);
  } else {
    mijnStip.setLatLng(mijnPositie);
    mijnCirkel.setLatLng(mijnPositie).setRadius(accuracy);
  }
  if (wachtOpCentreren) {
    wachtOpCentreren = false;
    kaart.setView(mijnPositie, 15);
  }
}

function opFout(fout) {
  locatieKnop.knop.classList.remove("zoekt");
  wachtOpCentreren = false;
  if (mijnPositie && fout.code !== fout.PERMISSION_DENIED) return; // tijdelijke hapering, stip blijft staan
  if (fout.code === fout.PERMISSION_DENIED) {
    melding(`Geen toegang tot je locatie. Je ziet het centrum van ${regioNaam()}.`);
  } else {
    melding("Je locatie is niet gevonden. Probeer het zo nog eens.");
  }
}

let volgId = null;
function startLocatie() {
  if (!("geolocation" in navigator)) {
    melding("Je browser kan je locatie niet delen.");
    return;
  }
  locatieKnop.knop.classList.add("zoekt");
  if (volgId !== null) navigator.geolocation.clearWatch(volgId);
  volgId = navigator.geolocation.watchPosition(opPositie, opFout, {
    enableHighAccuracy: true, timeout: 15000, maximumAge: 30000
  });
}

// ---- Welkom en locatie ----
// Brand guide: leg eerst uit waarom locatie helpt, vraag daarna pas toestemming.
const welkom = document.getElementById("welkom");
const WELKOM_GEZIEN = "spotty-welkom-gezien";
function welkomKlaar() {
  try { localStorage.setItem(WELKOM_GEZIEN, "1"); } catch { /* privé-modus: dan zie je het welkom opnieuw */ }
  welkom.close();
}
document.getElementById("welkom-locatie").addEventListener("click", () => { welkomKlaar(); startLocatie(); });
document.getElementById("welkom-rondkijken").addEventListener("click", welkomKlaar);
welkom.addEventListener("cancel", () => { try { localStorage.setItem(WELKOM_GEZIEN, "1"); } catch {} });

(async function start() {
  let gezien = false;
  try { gezien = localStorage.getItem(WELKOM_GEZIEN) === "1"; } catch {}
  if (!gezien) { welkom.showModal(); return; }
  // Al eerder toestemming gegeven? Dan direct naar je locatie.
  try {
    const status = await navigator.permissions?.query({ name: "geolocation" });
    if (status?.state === "granted") startLocatie();
  } catch { /* oudere browsers: wacht op de locatieknop */ }
})();

// ---- Zoeken ----
// Op naam, adres, soort of stad, binnen de geladen plekken. Hoofdletters en accenten maken niet uit.
const zoekPaneel = document.getElementById("zoek-paneel");
const zoekVeld = document.getElementById("zoek-veld");
const zoekLijst = document.getElementById("zoek-resultaten");
const zoekStatus = document.getElementById("zoek-status");
const MAX_RESULTATEN = 20;
const normaal = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const regioLabel = (id) => [...regioKiezer.options].find((o) => o.value === id)?.textContent || "";
let gevonden = [];

function zoek() {
  const woorden = normaal(zoekVeld.value).split(/\s+/).filter(Boolean);
  if (!woorden.length) {
    gevonden = [];
    zoekLijst.replaceChildren();
    zoekStatus.textContent = "";
    return;
  }
  const huidig = regioKiezer.value;
  gevonden = allePlekken
    .filter(({ plek }) => {
      const tekst = normaal([plek.naam, plek.adres, soortVoor(plek.soort).label, regioLabel(plek.regio)].join(" "));
      return woorden.every((w) => tekst.includes(w));
    })
    .sort((a, b) =>
      (normaal(b.plek.naam).startsWith(woorden[0]) - normaal(a.plek.naam).startsWith(woorden[0])) ||
      ((b.plek.regio === huidig) - (a.plek.regio === huidig)) ||
      a.plek.naam.localeCompare(b.plek.naam, "nl"))
    .slice(0, MAX_RESULTATEN);
  zoekLijst.innerHTML = gevonden.map(({ plek }, i) => {
    const soort = soortVoor(plek.soort);
    const details = [soort.label, plek.adres, regioLabel(plek.regio)].filter(Boolean).map(escape).join(" · ");
    return `<li><button type="button" data-resultaat="${i}">
      <span class="zoek-icoon">${soort.icoon}</span>
      <span><b>${escape(plek.naam)}</b><small>${details}</small></span>
    </button></li>`;
  }).join("");
  zoekStatus.textContent = !gevonden.length
    ? "Geen plekken gevonden. Probeer een ander woord, of tip de plek via Spot toevoegen bovenaan."
    : gevonden.length === MAX_RESULTATEN ? `De eerste ${MAX_RESULTATEN} plekken. Typ meer om te verfijnen.`
    : gevonden.length === 1 ? "1 plek gevonden" : `${gevonden.length} plekken gevonden`;
}

zoekVeld.addEventListener("input", zoek);
zoekVeld.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); if (gevonden.length) toonResultaat(gevonden[0]); }
});
zoekLijst.addEventListener("click", (e) => {
  const knop = e.target.closest("[data-resultaat]");
  if (knop) toonResultaat(gevonden[Number(knop.dataset.resultaat)]);
});

function toonResultaat(treffer) {
  if (!treffer) return;
  const { plek, marker } = treffer;
  zoekPaneel.close();
  if (!voldoet(plek)) {
    wisFilters();
    melding("De filters zijn gewist, zodat je deze plek ziet.");
  }
  if ([...regioKiezer.options].some((o) => o.value === plek.regio)) regioKiezer.value = plek.regio;
  kaart.setView(marker.getLatLng(), Math.max(kaart.getZoom(), 16));
  marker.openPopup();
}

document.getElementById("open-zoek").addEventListener("click", () => {
  zoekPaneel.showModal();
  zoekVeld.select();
});

// Regio's pas laden als alles hierboven klaar is (gebruikt mijnPositie)
laadRegios();
