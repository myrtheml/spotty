// Spotty — beheerpagina
// Inloggen via Supabase Auth (officiële client). Wat de beheerder mag, dwingt de database af met RLS
// en de tabel beheerders (DATA-REGELS.md v0.2). Deze pagina is alleen het scherm.
"use strict";

const SUPABASE_URL = "https://whbevpxjdjvuorvfqxqu.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_9F05nH46Ar53Uh9tpl4tow_EVPe0Pw3"; // publishable: bedoeld voor de frontend

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});

const SOORTEN = {
  "speeltuin": "Speeltuin", "kinderboerderij": "Kinderboerderij", "zwembad": "Zwembad",
  "restaurant-cafe": "Restaurant-café", "binnenspeeltuin": "Binnenspeeltuin", "overig": "Overig"
};
const LEEFTIJD = [["baby", "Baby"], ["dreumes", "Dreumes"], ["peuter", "Peuter"], ["kleuter", "Kleuter"]];
const EXTRA = [["terras", "Terras"], ["water", "Iets met water"]];
const ETEN = [["ontbijt", "Ontbijt"], ["lunch", "Lunch"], ["diner", "Diner"], ["borrel", "Borrelen"]];
const JA_NEE = [...LEEFTIJD, ...EXTRA, ...ETEN].map(([k]) => k);
const BINNEN_BUITEN = { binnen: "Binnen", buiten: "Buiten", beide: "Binnen en buiten" };

const $ = (id) => document.getElementById(id);
function escape(tekst) {
  return String(tekst ?? "").replace(/[&<>"']/g, (t) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[t]));
}
const veiligeLink = (url) => (typeof url === "string" && /^https:\/\/[^\s<>"'`]+$/.test(url) ? url : null);
const jaNee = (v) => (v === true ? "ja" : v === false ? "nee" : "onbekend");
const normaal = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

let meldingTimer;
function melding(tekst, ms = 4000) {
  const el = $("melding");
  el.textContent = tekst;
  el.hidden = false;
  clearTimeout(meldingTimer);
  meldingTimer = setTimeout(() => { el.hidden = true; }, ms);
}
// Foutmeldingen van de database in gewone taal
function uitleg(fout) {
  const m = String(fout?.message || fout || "");
  if (/row-level security|permission denied|Geen toestemming|42501/i.test(m)) return "Geen toestemming. Log opnieuw in met het beheerdersaccount.";
  if (/check constraint/i.test(m)) return "Een veld klopt niet: controleer naam (1–120 tekens), adres, Google Maps-link (https) en of de pin in Nederland staat.";
  if (/al verwerkt/i.test(m)) return "Deze tip is al verwerkt.";
  if (/JWT|session/i.test(m)) return "Je sessie is verlopen. Log opnieuw in.";
  return "Er ging iets mis. Probeer het opnieuw.";
}

// ---- Inloggen ----
let regios = [];
async function toonScherm() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    $("inlog-blok").hidden = false;
    $("beheer-blok").hidden = true;
    $("uitloggen").hidden = true;
    return;
  }
  // Alleen een beheerder ziet regio's (RLS). Geen regio's = geen beheerdersrecht.
  const { data, error } = await sb.from("regios").select("id,naam,centrum_lat,centrum_lon,actief").order("naam");
  if (error || !data?.length) {
    await sb.auth.signOut();
    $("inlog-blok").hidden = false;
    $("beheer-blok").hidden = true;
    $("inlog-fout").textContent = "Dit account heeft geen beheerdersrechten.";
    return;
  }
  regios = data;
  $("inlog-blok").hidden = true;
  $("beheer-blok").hidden = false;
  $("uitloggen").hidden = false;
  vulRegioKeuzes();
  await Promise.all([laadTips(), laadPlekken()]);
}

$("inlog-formulier").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target.elements;
  $("inlog-fout").textContent = "";
  if (!f.email.value || !f.wachtwoord.value) {
    $("inlog-fout").textContent = "Vul je e-mailadres en wachtwoord in.";
    return;
  }
  const knop = e.target.querySelector("button[type=submit]");
  knop.disabled = true;
  const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.wachtwoord.value });
  knop.disabled = false;
  f.wachtwoord.value = "";
  if (error) {
    $("inlog-fout").textContent =
      error.code === "email_provider_disabled" ? "Inloggen met e-mail staat uit in Supabase (Authentication → Sign In / Providers → Email)." :
      error.code === "over_request_rate_limit" || error.status === 429 ? "Te veel pogingen. Wacht een paar minuten en probeer het opnieuw." :
      "Inloggen lukt niet. Controleer je e-mailadres en wachtwoord.";
    return;
  }
  toonScherm();
});

$("uitloggen").addEventListener("click", async () => {
  await sb.auth.signOut();
  location.reload();
});

// ---- Tabs ----
for (const [tab, paneel] of [["tab-tips", "paneel-tips"], ["tab-plekken", "paneel-plekken"]]) {
  $(tab).addEventListener("click", () => {
    for (const [t, p] of [["tab-tips", "paneel-tips"], ["tab-plekken", "paneel-plekken"]]) {
      $(t).setAttribute("aria-selected", String(t === tab));
      $(p).hidden = p !== paneel;
    }
  });
}

function vulRegioKeuzes() {
  const opties = regios.map((r) => `<option value="${escape(r.id)}">${escape(r.naam)}${r.actief ? "" : " (niet actief)"}</option>`).join("");
  $("veld-regio").innerHTML = opties;
  $("plek-regio").innerHTML = `<option value="">Alle regio's</option>${opties}`;
  $("veld-soort").innerHTML = Object.entries(SOORTEN).map(([k, n]) => `<option value="${k}">${escape(n)}</option>`).join("");
  const keuze = (k, n) => `<label class="veld"><span>${escape(n)}</span><select name="${k}"><option value="">Onbekend</option><option value="true">Ja</option><option value="false">Nee</option></select></label>`;
  $("velden-leeftijd").innerHTML = LEEFTIJD.map(([k, n]) => keuze(k, n)).join("");
  $("velden-extra").innerHTML = EXTRA.map(([k, n]) => keuze(k, n)).join("");
  $("velden-eten").innerHTML = ETEN.map(([k, n]) => keuze(k, n)).join("");
}
const regioNaam = (id) => regios.find((r) => r.id === id)?.naam || id;

// ---- Tips ----
let tips = [];
async function laadTips() {
  const { data, error } = await sb.from("tips").select("*").eq("verwerkt", false).order("ingestuurd_op");
  if (error) { melding(uitleg(error)); return; }
  tips = data;
  $("tips-aantal").textContent = tips.length ? `(${tips.length})` : "";
  if (!tips.length) {
    $("tips-lijst").innerHTML = '<p class="leeg">Geen nieuwe tips. Alles is bekeken.</p>';
    return;
  }
  $("tips-lijst").innerHTML = tips.map((t, i) => {
    const link = veiligeLink(t.maps_link);
    const fases = LEEFTIJD.filter(([k]) => t[k] === true).map(([, n]) => n).join(", ") || "onbekend";
    const eten = ETEN.filter(([k]) => t[k] === true).map(([, n]) => n.toLowerCase()).join(", ") ||
      (ETEN.every(([k]) => t[k] === false) ? "nee" : "onbekend");
    return `<article class="kaart-blok tip">
      <h3>${escape(t.naam)}</h3>
      <dl>
        <dt>Soort</dt><dd>${escape(SOORTEN[t.soort] || t.soort)}</dd>
        <dt>Adres</dt><dd>${escape(t.adres || "—")}</dd>
        <dt>Maps-link</dt><dd>${link ? `<a href="${escape(link)}" target="_blank" rel="noopener noreferrer">Openen in Google Maps</a>` : "—"}</dd>
        <dt>Leeftijd</dt><dd>${escape(fases)}</dd>
        <dt>Binnen/buiten</dt><dd>${escape(BINNEN_BUITEN[t.binnen_buiten] || "onbekend")}</dd>
        <dt>Terras · water</dt><dd>${jaNee(t.terras)} · ${jaNee(t.water)}</dd>
        <dt>Eten en drinken</dt><dd>${escape(eten)}</dd>
        <dt>Tip</dt><dd>${escape(t.tip || "—")}</dd>
        <dt>Ingestuurd</dt><dd>${escape(new Date(t.ingestuurd_op).toLocaleString("nl-NL"))}</dd>
      </dl>
      <div class="acties">
        <button type="button" class="knop knop-primair knop-klein" data-goedkeuren="${i}">Plek kiezen en goedkeuren</button>
        <button type="button" class="knop knop-rustig knop-klein" data-afwijzen="${i}">Afwijzen</button>
        <button type="button" class="knop knop-gevaar knop-klein" data-spam="${i}">Verwijderen (spam)</button>
      </div>
    </article>`;
  }).join("");
}

$("tips-lijst").addEventListener("click", async (e) => {
  const knop = e.target.closest("button");
  if (!knop) return;
  if (knop.dataset.goedkeuren) openVenster({ tip: tips[Number(knop.dataset.goedkeuren)] });
  if (knop.dataset.afwijzen) {
    const t = tips[Number(knop.dataset.afwijzen)];
    const reden = prompt(`Waarom wijs je "${t.naam}" af? (optioneel)`, "");
    if (reden === null) return;
    const notitie = `Afgewezen${reden.trim() ? ": " + reden.trim().slice(0, 300) : ""}`;
    const { error } = await sb.from("tips").update({ verwerkt: true, notitie }).eq("id", t.id);
    if (error) { melding(uitleg(error)); return; }
    melding("Tip afgewezen.");
    laadTips();
  }
  if (knop.dataset.spam) {
    const t = tips[Number(knop.dataset.spam)];
    if (!confirm(`"${t.naam}" definitief verwijderen?`)) return;
    const { error } = await sb.from("tips").delete().eq("id", t.id);
    if (error) { melding(uitleg(error)); return; }
    melding("Tip verwijderd.");
    laadTips();
  }
});

// ---- Plekken ----
let plekken = [];
async function laadPlekken() {
  const { data, error } = await sb.from("plekken").select("*").order("naam");
  if (error) { melding(uitleg(error)); return; }
  plekken = data;
  toonPlekken();
}
function toonPlekken() {
  const woorden = normaal($("plek-zoek").value).split(/\s+/).filter(Boolean);
  const regio = $("plek-regio").value;
  const lijst = plekken.filter((p) =>
    (!regio || p.regio === regio) &&
    woorden.every((w) => normaal(`${p.naam} ${p.adres || ""} ${SOORTEN[p.soort] || ""}`).includes(w)));
  $("plekken-teller").textContent = `${lijst.length} van ${plekken.length} plekken`;
  $("plekken-lijst").innerHTML = lijst.slice(0, 200).map((p) => `<li class="plek-rij">
    <button type="button" data-plek="${escape(p.id)}">
      <span><b>${escape(p.naam)}</b><small>${escape([SOORTEN[p.soort], p.adres, regioNaam(p.regio)].filter(Boolean).join(" · "))}</small></span>
      ${p.zichtbaar ? "" : '<span class="label">Verborgen</span>'}
    </button></li>`).join("");
}
$("plek-zoek").addEventListener("input", toonPlekken);
$("plek-regio").addEventListener("change", toonPlekken);
$("plekken-lijst").addEventListener("click", (e) => {
  const knop = e.target.closest("[data-plek]");
  if (knop) openVenster({ plek: plekken.find((p) => p.id === knop.dataset.plek) });
});
$("nieuwe-plek").addEventListener("click", () => openVenster({}));

// ---- Venster: bewerken / nieuw / tip goedkeuren ----
const venster = $("plek-venster");
const form = $("plek-formulier");
let modus = null; // { soort: "bewerk" | "nieuw" | "tip", id }
let miniKaart = null;
let pin = null;
let positie = null;

function zetPositie(latlng, verschuif = false) {
  positie = { lat: Number(latlng.lat.toFixed(7)), lon: Number(latlng.lng.toFixed(7)) };
  if (!pin) {
    // Eigen pin (spot-pin uit het logo); het standaardplaatje van Leaflet staat op een andere server en valt buiten de CSP
    const icoon = L.divIcon({
      className: "",
      html: '<img src="spotty-de-spot.svg" alt="" width="32" height="35" style="display:block;filter:drop-shadow(0 2px 3px rgba(45,41,38,.35))">',
      iconSize: [32, 35], iconAnchor: [16, 34]
    });
    pin = L.marker(latlng, { icon: icoon, draggable: true, keyboard: true, title: "Plek (sleep om te verplaatsen)" }).addTo(miniKaart);
    pin.on("dragend", () => zetPositie(pin.getLatLng()));
  } else {
    pin.setLatLng(latlng);
  }
  if (verschuif) miniKaart.setView(latlng, 17);
  $("positie-tekst").textContent = `Gekozen: ${positie.lat}, ${positie.lon}. Sleep de pin om bij te stellen.`;
}

function openVenster({ plek, tip }) {
  modus = plek ? { soort: "bewerk", id: plek.id, bron: plek.bron } : tip ? { soort: "tip", id: tip.id } : { soort: "nieuw" };
  form.reset();
  $("plek-fout").textContent = "";
  $("adres-resultaten").replaceChildren();
  positie = null;
  const bron = plek || tip || {};
  $("plek-venster-titel").textContent = plek ? "Plek bewerken" : tip ? `Tip goedkeuren: ${tip.naam}` : "Nieuwe plek";
  // Bij een tip neemt de database de inhoud over uit de tip; hier kies je alleen regio en locatie.
  $("plek-velden").hidden = modus.soort === "tip";
  $("plek-opslaan").textContent = modus.soort === "tip" ? "Goedkeuren en op de kaart zetten" : "Opslaan";
  const f = form.elements;
  if (modus.soort !== "tip") {
    f.naam.value = bron.naam || "";
    f.soort.value = bron.soort || "speeltuin";
    f.binnen_buiten.value = bron.binnen_buiten || "";
    f.adres.value = bron.adres || "";
    f.maps_link.value = bron.maps_link || "";
    f.tip.value = bron.tip || "";
    for (const k of JA_NEE) f[k].value = bron[k] === true ? "true" : bron[k] === false ? "false" : "";
    f.zichtbaar.checked = plek ? plek.zichtbaar : true;
  }
  f.regio.value = plek?.regio || regios.find((r) => r.actief)?.id || regios[0].id;
  $("adres-zoek").value = tip?.adres || "";
  $("positie-tekst").textContent = "Tik op de kaart om de plek te kiezen, of zoek een adres.";

  venster.showModal();
  venster.scrollTop = 0; // altijd bovenaan beginnen, bij de naam
  if (!miniKaart) {
    miniKaart = L.map("mini-kaart");
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers'
    }).addTo(miniKaart);
    miniKaart.on("click", (e) => zetPositie(e.latlng));
  }
  if (pin) { pin.remove(); pin = null; }
  const regio = regios.find((r) => r.id === f.regio.value) || regios[0];
  miniKaart.setView([regio.centrum_lat, regio.centrum_lon], 13);
  setTimeout(() => {
    miniKaart.invalidateSize();
    if (plek) zetPositie(L.latLng(plek.lat, plek.lon), true);
    else if (tip?.adres) zoekAdres();
    venster.scrollTop = 0;
  }, 50);
}

venster.querySelectorAll("[data-sluit]").forEach((k) => k.addEventListener("click", () => venster.close()));
form.elements.regio.addEventListener("change", () => {
  const r = regios.find((x) => x.id === form.elements.regio.value);
  if (r && !positie) miniKaart.setView([r.centrum_lat, r.centrum_lon], 13);
});

// Adres zoeken via de PDOK Locatieserver (gratis overheidsdienst, alleen het zoekwoord gaat erheen)
async function zoekAdres() {
  const q = $("adres-zoek").value.trim();
  const lijst = $("adres-resultaten");
  if (q.length < 3) { lijst.replaceChildren(); return; }
  try {
    const url = `https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?rows=5&fl=weergavenaam,centroide_ll&q=${encodeURIComponent(q)}`;
    const antwoord = await fetch(url);
    if (!antwoord.ok) throw new Error(`HTTP ${antwoord.status}`);
    const docs = (await antwoord.json())?.response?.docs || [];
    const treffers = docs.map((d) => {
      const m = /POINT\(([-\d.]+) ([-\d.]+)\)/.exec(d.centroide_ll || "");
      return m ? { naam: String(d.weergavenaam || ""), lat: Number(m[2]), lon: Number(m[1]) } : null;
    }).filter((t) => t && Number.isFinite(t.lat) && Number.isFinite(t.lon));
    lijst.innerHTML = treffers.length
      ? treffers.map((t, i) => `<li><button type="button" data-adres="${i}">${escape(t.naam)}</button></li>`).join("")
      : '<li class="hulp">Geen adres gevonden. Tik de plek aan op de kaart.</li>';
    lijst.onclick = (e) => {
      const k = e.target.closest("[data-adres]");
      if (!k) return;
      const t = treffers[Number(k.dataset.adres)];
      zetPositie(L.latLng(t.lat, t.lon), true);
      if (modus.soort !== "tip" && !form.elements.adres.value) form.elements.adres.value = t.naam.slice(0, 200);
      lijst.replaceChildren();
    };
  } catch (fout) {
    console.error(fout);
    lijst.innerHTML = '<li class="hulp">Adres zoeken lukt nu niet. Tik de plek aan op de kaart.</li>';
  }
}
$("adres-zoek-knop").addEventListener("click", zoekAdres);
$("adres-zoek").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); zoekAdres(); } });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = form.elements;
  const fout = $("plek-fout");
  fout.textContent = "";
  if (!positie) { fout.textContent = "Kies eerst de plek op de kaart."; return; }
  const opslaan = $("plek-opslaan");
  opslaan.disabled = true;
  try {
    if (modus.soort === "tip") {
      const { error } = await sb.rpc("keur_tip_goed", { p_tip: modus.id, p_lat: positie.lat, p_lon: positie.lon, p_regio: f.regio.value });
      if (error) throw error;
      melding("Goedgekeurd. De plek staat op de kaart.");
      venster.close();
      await Promise.all([laadTips(), laadPlekken()]);
      return;
    }
    const naam = f.naam.value.trim();
    if (!naam) { fout.textContent = "Vul een naam in."; return; }
    const link = f.maps_link.value.trim();
    if (link && !veiligeLink(link)) { fout.textContent = "De Google Maps-link moet met https:// beginnen."; return; }
    const gegevens = {
      naam, soort: f.soort.value, regio: f.regio.value, lat: positie.lat, lon: positie.lon,
      adres: f.adres.value.trim() || null, maps_link: link || null,
      binnen_buiten: f.binnen_buiten.value || null, tip: f.tip.value.trim() || null,
      zichtbaar: f.zichtbaar.checked
    };
    for (const k of JA_NEE) gegevens[k] = f[k].value === "" ? null : f[k].value === "true";
    const { error } = modus.soort === "bewerk"
      ? await sb.from("plekken").update(gegevens).eq("id", modus.id)
      : await sb.from("plekken").insert({ ...gegevens, bron: "eigen" });
    if (error) throw error;
    melding(modus.soort === "bewerk" ? "Opgeslagen." : "Plek toegevoegd.");
    venster.close();
    await laadPlekken();
  } catch (err) {
    console.error(err);
    fout.textContent = uitleg(err);
  } finally {
    opslaan.disabled = false;
  }
});

sb.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT") $("beheer-blok").hidden = true; });
toonScherm();
