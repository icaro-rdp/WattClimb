import type { Messages } from "../types";

export const itMessages: Messages = {
  app: {
    name: "WattClimb",
    tagline: "Scoperta salite su Target Effort e attributi",
  },
  a11y: {
    sidebarLabel: "Barra laterale scoperta Climb",
    searchModeLabel: "Modalità di ricerca",
    dockLabel: "Dock area di lavoro",
    closeWindowLabel: "Chiudi",
  },
  modes: {
    byEffort: "Per Effort",
    byAttributes: "Per Attributi",
    effortHintBlank:
      "Completa i dati biometrici del Rider Profile nella Dock per sbloccare Target Effort, Effort Window e Match Score.",
  },
  sidebar: {
    searchModeLabel: "Modalità di ricerca",
    radiusLabel: "Raggio",
    loadingClimbs: "Caricamento chunk locali…",
    loadError: "Impossibile caricare i chunk Climb dalla rotta locale.",
    retry: "Riprova",
    resultsCount: "{count} Climb entro {radius}",
    emptyResultsTitle: "Nessun Climb in questo raggio locale",
    emptyResultsBody:
      "La fixture attuale copre Lombardia, Stelvio, Dolomiti e Pirenei. Prova Lombardia / Alpi o amplia il raggio fino a 100 km.",
    unverifiedSurface: "non verificato",
    continuationChip: "Prosegue → {gap} tratto",
    highAltitudeChip: "> 1.500 m",
    minorDipChip: "Include breve discesa (-{loss})",
    sampleLocations: {
      lombardy: "Lombardia / Alpi",
      dolomites: "Dolomiti",
      pyrenees: "Pirenei",
      girona: "Girona",
      newYork: "New York (Fuori UE)",
    },
  },
  surfaces: {
    paved: "Asfalto",
    cobbles: "Pavé",
    gravel: "Sterrato",
    any: "Tutti",
  },
  climbCard: {
    distanceAway: "a {distance}",
    lengthLabel: "Lunghezza",
    gainLabel: "Dislivello",
    avgGradeLabel: "Pendenza",
  },
  coverage: {
    outsideEurope:
      "WattClimb copre attualmente l'Europa — la copertura mondiale è in sviluppo",
    quickJumpLabel: "Vai subito a:",
    noLocalChunksYet:
      "Coordinate in Europa, ma nessun chunk locale è presente qui nella fixture corrente.",
  },
  mapShell: {
    title: "Area Mappa Climb",
    subtitle:
      "Contenitore MapLibre GL JS a tutta pagina pronto per pin interattivi, polilinee per pendenza e sincronizzazione Effort Window.",
    centerLabel: "Centro",
    radiusLabel: "Raggio",
    climbsPlotted: "{count} Climb trovati",
    attribution: "Slot MapLibre · OpenFreeMap e © collaboratori OpenStreetMap",
  },
  dock: {
    rider: "Rider Profile",
    bikeGearing: "Gearing Setup",
    surface: "Fondo",
    environment: "Ambiente",
    settings: "Impostazioni",
    account: "Account",
    support: "Supporto",
    closeHint: "Esc o clic esterno per chiudere",
    incompleteBadge: "Biometria mancante",
    windows: {
      riderTitle: "Rider Profile",
      riderDescription:
        "Peso, altezza, FTP, cadenza minima confortevole e postura in salita configureranno il calcolo di Effort Window e Match Score.",
      bikeTitle: "Gearing Setup",
      bikeDescription:
        "Peso bici + equipaggiamento, rapporto minimo corona/pignone e circonferenza ruota determinano la sostenibilità sui tratti più ripidi.",
      surfaceTitle: "Fondo Preferito",
      surfaceDescription:
        "Scegli le preferenze di fondo stradale (Asfalto, Pavé, Sterrato o Tutti) e la gestione dei tratti OSM non verificati.",
      environmentTitle: "Ambiente",
      environmentDescription:
        "Imposta la temperatura ambiente per la densità dell'aria ρ(h, T) oppure usa il profilo standard ISA.",
      settingsTitle: "Impostazioni",
      settingsDescription:
        "Configura la lingua bilingue IT / EN, il tema macOS glass Chiaro / Scuro e il sistema di unità.",
      accountTitle: "Account e Sincronizzazione",
      accountDescription:
        "Modalità ospite locale attiva. Qui si collegheranno Supabase Auth, accesso beta e controlli privacy EU/GDPR.",
      supportTitle: "Supporta WattClimb",
      supportDescription:
        "WattClimb è gratuito e non commerciale su Vercel Hobby, Cloudflare R2 e Supabase Free.",
      supportCta: "Offri un caffè",
    },
  },
  settings: {
    languageLabel: "Lingua",
    languageAutoHint:
      "Rilevata automaticamente dal browser (it* → IT, altrimenti EN)",
    themeLabel: "Aspetto",
    dark: "Scuro",
    light: "Chiaro",
    unitsLabel: "Unità",
    metric: "Metrico",
    imperial: "Imperiale",
  },
  tooltips: {
    infoAriaLabel: "Maggiori informazioni",
    searchMode:
      "Per Attributi esplora i Climb per caratteristiche fisiche. Per Effort abbina un Target Effort a una Effort Window e a un Match Score 0–100 usando il tuo Rider Profile.",
    radius:
      "Distanza calcolata dal centro di ricerca alla coordinata base di ciascun Climb (fino a 100 km / 62 mi).",
    unverifiedSurface:
      "Su OpenStreetMap mancava il tag esplicito del fondo stradale: superficie e resistenza al rotolamento sono state dedotte dalla classe stradale.",
    continuation:
      "Due tratti in salita vicini separati da un'interruzione oltre i limiti di unione restano collegati come proseguimento del Climb.",
    units:
      "Predefinito in base alla lingua del browser (en-US → Imperiale, altrimenti Metrico). I calcoli fisici restano sempre in unità SI.",
  },
};
