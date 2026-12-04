// Plekken voor Spotty.
// Stap 1: met de hand gevuld. Vanaf stap 4 wordt dit bestand gegenereerd uit plekken.xlsx.
// De twee VOORBEELD-plekken zijn testdata en verdwijnen zodra de echte plekken erin staan.
window.SPOTTY_PLEKKEN = [
  {
    naam: "Pierenbadje Westerpark",
    soort: "Zwembad",
    lat: 52.387631,
    lon: 4.873598,
    fases: { baby: true, dreumes: true, peuter: true, kleuter: true },
    binnenBuiten: "buiten",
    terras: false,
    water: true,
    tip: "Neem handdoek en je eigen picknick mee",
    bron: "eigen",
    mapsLink: "https://maps.app.goo.gl/P8oQToK3wczB5JPr5"
  },
  {
    naam: "VOORBEELD — Speeltuin Erasmuspark",
    soort: "Speeltuin",
    lat: 52.3747,
    lon: 4.8548,
    fases: { baby: false, dreumes: true, peuter: true, kleuter: true },
    binnenBuiten: "buiten",
    terras: false,
    water: false,
    tip: "Testplek: gegevens zijn verzonnen.",
    bron: "eigen",
    mapsLink: ""
  },
  {
    naam: "VOORBEELD — Café met kinderhoek",
    soort: "Restaurant-café",
    lat: 52.3793,
    lon: 4.8496,
    fases: { baby: true, dreumes: true, peuter: true, kleuter: false },
    binnenBuiten: "beide",
    terras: true,
    water: false,
    tip: "Testplek: gegevens zijn verzonnen.",
    bron: "OSM",
    mapsLink: ""
  }
];
