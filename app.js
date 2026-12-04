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
  "speeltuin":       { label: "Speeltuin",       icoon: svg('<path d="M4 21 7 4h10l3 17"/><path d="M10 4v10M14 4v10M9 14h6"/>') },
  "kinderboerderij": { label: "Kinderboerderij", icoon: svg('<path d="M3 21V10l9-6 9 6v11z"/><path d="M9 21v-6h6v6"/>') },
  "zwembad":         { label: "Zwembad",         icoon: svg('<path d="M2 19c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><path d="M8 15V6a2 2 0 0 1 4 0M14 15V6a2 2 0 0 1 4 0M8 9h6M8 12h6"/>') },
  "restaurant-cafe": { label: "Restaurant-café", icoon: svg('<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2 2 0 0 1 0 4H16M8 3v3M12 3v3"/>') },
  "binnenspeeltuin": { label: "Binnenspeeltuin", icoon: svg('<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/><circle cx="12" cy="15" r="2.5"/>') },
  "overig":          { label: "Overig",          icoon: svg('<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>') }
};
const soortVoor = (soort) => SOORTEN[soort] || SOORTEN["overig"];

const INFO = {
  leeftijd: svg('<circle cx="12" cy="6" r="2.5"/><path d="M8 21v-5l-2-3 3-3h6l3 3-2 3v5"/>'),
  binnen:   svg('<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/>'),
  buiten:   svg('<path d="M12 21v-6"/><path d="M12 3 6 13h12z"/>'),
  terras:   svg('<path d="M3 10h18L12 4z"/><path d="M12 10v11M8 21h8"/>'),
  water:    svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
  route:    svg('<path d="M7 17 17 7M9 7h8v8"/>')
};
const FASES = [["baby", "Baby"], ["dreumes", "Dreumes"], ["peuter", "Peuter"], ["kleuter", "Kleuter"]];
const BINNEN_BUITEN = { binnen: "Binnen", buiten: "Buiten", beide: "Binnen en buiten" };

// ---- Kaart ----
// Start op het centrum van Amsterdam; met toestemming springt hij naar jouw locatie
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
      </ul>
      ${p.tip ? `<div class="tip"><b>Tip</b>${escape(p.tip)}</div>` : ""}
      ${p.bron === "osm" ? '<p class="bron">Bron: OpenStreetMap-bijdragers</p>' : ""}
      <a class="route" href="${escape(routeLink(p))}" target="_blank" rel="noopener noreferrer">Route ${INFO.route}</a>
    </div>`;
}

function zetOpKaart(p) {
  const lat = Number(p.lat), lon = Number(p.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return; // kapotte coördinaten overslaan
  const icoon = L.divIcon({
    className: "",
    html: `<div class="pin-vlak"><div class="pin ${p.bron === "eigen" ? "eigen" : ""}">${soortVoor(p.soort).icoon}</div></div>`,
    iconSize: [44, 46],
    iconAnchor: [22, 43],
    popupAnchor: [0, -40]
  });
  const marker = L.marker([lat, lon], { icon: icoon, title: String(p.naam ?? ""), alt: String(p.naam ?? "") })
    .addTo(kaart)
    .bindPopup(kaartje({ ...p, lat, lon }));
  // Selectie = extra ring rond de pin
  marker.on("popupopen", () => marker.getElement()?.querySelector(".pin")?.classList.add("actief"));
  marker.on("popupclose", () => marker.getElement()?.querySelector(".pin")?.classList.remove("actief"));
}

// ---- Plekken ophalen uit Supabase ----
// RLS zorgt dat alleen zichtbare plekken in actieve regio's terugkomen.
const VELDEN = "id,naam,soort,lat,lon,baby,dreumes,peuter,kleuter,binnen_buiten,terras,water,tip,bron,maps_link";

async function laadPlekken() {
  try {
    const antwoord = await fetch(`${SUPABASE_URL}/rest/v1/plekken?select=${VELDEN}`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY }
    });
    if (!antwoord.ok) throw new Error(`HTTP ${antwoord.status}`);
    const plekken = await antwoord.json();
    plekken.forEach(zetOpKaart);
  } catch (fout) {
    console.error("Plekken laden mislukt:", fout);
    melding("De plekken konden niet worden geladen. Probeer het zo nog eens.", 8000);
  }
}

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
      radius: accuracy, stroke: false, fillColor: "#2f6fd6", fillOpacity: .12, interactive: false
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
    melding("Geen toegang tot je locatie. Je ziet het centrum van Amsterdam.");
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

startLocatie();
