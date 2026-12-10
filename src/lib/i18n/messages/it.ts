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
    effortPreviewBanner:
      "Anteprima Target Effort live: {power} W (88% FTP) · {duration} min · {cadence} RPM min",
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
    riderSummaryStrip: "{weight} · {ftp} W ({wkg} W/kg) · {gear} · {cadence} RPM",
    matchScoreLabel: "Match {score}",
    minRpmLabel: "min {rpm} RPM",
    cadenceLimitedLabel: "Cadenza limite",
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
    completeBadge: "Pronto",
    windows: {
      riderTitle: "Rider Profile",
      riderDescription:
        "Peso, altezza, FTP, cadenza minima confortevole e postura guidano il calcolo di Effort Window e Match Score.",
      bikeTitle: "Gearing Setup",
      bikeDescription:
        "Peso bici + equipaggiamento, rapporto minimo e circonferenza ruota determinano la cadenza sui tratti più ripidi.",
      surfaceTitle: "Fondo Preferito",
      surfaceDescription:
        "Scegli il fondo stradale predefinito e se includere strade con superficie OSM non verificata.",
      environmentTitle: "Ambiente",
      environmentDescription:
        "Imposta una temperatura ambiente manuale per ρ(h, T) oppure usa il profilo standard ISA.",
      settingsTitle: "Impostazioni",
      settingsDescription:
        "Configura la lingua bilingue IT / EN, il tema macOS glass Chiaro / Scuro e il sistema di unità.",
      accountTitle: "Account e Sincronizzazione",
      accountDescription:
        "Gestisci la modalità ospite locale, la sincronizzazione Supabase Auth, l'esportazione JSON e la cancellazione EU/GDPR.",
      supportTitle: "Supporta WattClimb",
      supportDescription:
        "WattClimb è gratuito e non commerciale su Vercel Hobby, Cloudflare R2 e Supabase Free.",
      supportCta: "Offri un caffè",
    },
  },
  profile: {
    weightLabel: "Peso ciclista",
    heightLabel: "Altezza ciclista",
    heightFeetLabel: "ft",
    heightInchesLabel: "in",
    ftpLabel: "FTP",
    ftpPerKgBadge: "{wkg} W/kg",
    minCadenceLabel: "Cadenza minima confortevole",
    advancedPhysicsToggle: "Aerodinamica avanzata",
    postureLabel: "Postura in salita",
    postures: {
      tops: "Manubrio alto / Tops (1.15×)",
      hoods: "Comandi / Hoods (1.00×)",
      drops: "Presa bassa / Drops (0.90×)",
    },
    estimatedCdaLabel: "CdA stimato: {cda} m²",
    bikeWeightLabel: "Peso bici + equipaggiamento",
    bikeTypeLabel: "Tipo di bici",
    bikeTypes: {
      road: "Strada",
      gravel: "Gravel",
      mtb: "MTB",
    },
    gearingAndTiresLabel: "Rapporti e pneumatici",
    summaryFrontLabel: "Corona",
    summaryRearLabel: "Cassetta",
    summaryTireLabel: "Gomma",
    summaryWheelLabel: "Ruota",
    wheelSizeLabel: "Misura ruota",
    gearingSummaryChip: "{ring}/{cog} ({ratio}) · {tire} · min {speed}",
    minViableSpeedLabel: "Velocità min @ {cadence} RPM",
    advancedCustomToggle: "Valori personalizzati avanzati",
    frontChainringLabel: "Corona anteriore minima",
    rearCassetteLabel: "Pignone posteriore massimo",
    customTeethLabel: "Denti personalizzati",
    tireSizeLabel: "Sezione pneumatico",
    tireCustomOption: "Personalizzato",
    wheelCircumferenceLabel: "Circonferenza ruota",
    defaultSurfaceLabel: "Fondo predefinito",
    includeUnverifiedLabel: "Includi fondi OSM non verificati",
    includeUnverifiedHint:
      "Se attivo, le strade senza tag OSM esplicito restano visibili e marcate come non verificate.",
    tempModeLabel: "Modello temperatura",
    tempModeIsa: "ISA auto",
    tempModeManual: "Manuale",
    ambientTempLabel: "Temperatura ambiente",
    airDensitySeaLevel: "0 m: {rho} kg/m³",
    airDensityAltitude: "1.500 m: {rho} kg/m³",
    isaFormulaHint: "Il profilo ISA usa 15 °C al livello del mare (-6,5 °C / 1.000 m).",
    invalidNumberHint: "Inserisci un numero valido.",
    outOfRangeHint: "Inserisci un valore tra {min} e {max} {unit}.",
    missingBiometricsHint: "Richiesto per sbloccare la ricerca Per Effort.",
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
    privacyLink: "Privacy & Informativa EU/GDPR",
  },
  account: {
    guestStatus: "Modalità ospite (browser locale)",
    guestDescription:
      "Il tuo Rider Profile è salvato localmente in questo browser. Accedi per sincronizzarlo tra dispositivi.",
    signedInAs: "Accesso effettuato come {email}",
    memoryFallbackNotice:
      "Archiviazione locale limitata: il Rider Profile resta in memoria per questa sessione.",
    syncStatuses: {
      local_only: "Solo locale",
      syncing: "Sincronizzazione…",
      synced: "Sincronizzato su cloud UE",
      error: "Errore sincronizzazione",
    },
    signInWithGoogle: "Continua con Google",
    magicLinkEmailLabel: "Magic link via email",
    magicLinkEmailPlaceholder: "tu@esempio.com",
    sendMagicLink: "Invia magic link",
    magicLinkSent: "Magic link inviato a {email}. Controlla la posta.",
    supabaseUnconfiguredNotice:
      "Sincronizzazione cloud disattivata in locale (credenziali Supabase non configurate). La modalità ospite usa localStorage.",
    signOut: "Esci",
    resetLocalProfile: "Cancella Rider Profile locale",
    exportJson: "Esporta il mio profilo (JSON)",
    deleteAccount: "Elimina account e dati",
    deleteConfirmPrompt:
      "Eliminare definitivamente l'account Supabase, l'accesso beta e il Rider Profile nel cloud?",
    deleteConfirmAction: "Conferma eliminazione",
    deleteCancel: "Annulla",
    deleting: "Eliminazione…",
    conflictToastTitle: "Rider Profile cloud caricato",
    conflictToastBody:
      "Il profilo salvato nel cloud differiva dalle modifiche locali in questo browser.",
    keepLocalEdits: "Mantieni modifiche locali?",
    dismissConflict: "Usa cloud",
    openFullLogin: "Apri pagina di accesso",
  },
  authPages: {
    backToWorkspace: "Torna a WattClimb",
    loginTitle: "Accedi a WattClimb",
    loginSubtitle:
      "Sincronizza il tuo Rider Profile nel cloud UE con Google o magic link via email.",
    friendsOnlyNotice:
      "Beta privata attiva (accesso solo su invito). Accedi con un indirizzo email approvato.",
    continueAsGuest: "Continua come ospite (localStorage)",
    authErrorDefault: "Autenticazione non riuscita. Riprova.",
    authErrorNotConfigured:
      "La modalità friends_only è attiva, ma le credenziali Supabase non sono configurate.",
    authErrorCallback:
      "Il link di accesso è scaduto o già usato. Richiedi un nuovo magic link o riprova con Google.",
    pendingTitle: "Beta privata — accesso in attesa",
    pendingSubtitle:
      "Il tuo account è verificato ed è in attesa di approvazione nella lista tester.",
    pendingSignedInAs: "Accesso effettuato come {email}",
    pendingBody:
      "Chiedi al gestore di WattClimb di abilitare la tua email, poi clicca Verifica accesso.",
    checkAccessAgain: "Verifica accesso",
    privacyTitle: "Privacy & Informativa EU/GDPR",
    privacySubtitle:
      "Archiviazione minima e strettamente funzionale ospitata in UE (Francoforte, eu-central-1).",
    privacyLead:
      "WattClimb è uno strumento gratuito e non commerciale per il ciclismo. Non usiamo cookie pubblicitari, traccianti di terze parti o profilazione.",
    privacySections: {
      dataTitle: "1. Dati salvati",
      dataItems: [
        "JSON del Rider Profile (biometria, Gearing Setup, fondo, postura, cadenza e preferenze di unità/temperatura) nel localStorage del browser e, se accedi, su Supabase Postgres.",
        "Email di autenticazione, ID utente e stato tester beta (user_access) quando scegli di accedere con Google OAuth o Email Magic Link.",
      ],
      storageTitle: "2. Cookie e archiviazione locale",
      storageBody:
        "Usiamo esclusivamente cookie di sessione strettamente necessari (Supabase SSR) e chiavi localStorage funzionali (tema, lingua, unità, Rider Profile).",
      rightsTitle: "3. Diritti GDPR (Esportazione e Cancellazione)",
      rightsBody:
        "Dalla finestra Account nella Dock puoi esportare il tuo Rider Profile in JSON con un clic o eliminare definitivamente account e dati cloud/locali all'istante.",
      hostingTitle: "4. Regione di hosting",
      hostingBody:
        "Supabase Auth e Postgres sono ospitati in eu-central-1 (Francoforte, UE). I chunk statici dei Climb sono serviti in sola lettura senza dati personali.",
    },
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
    ftp: "Functional Threshold Power in watt. Guida velocità, durata e rapporto peso/potenza (W/kg) del Target Effort.",
    minCadence:
      "Cadenza minima confortevole sui tratti ripidi. Qualsiasi tratto di 100 m sotto questa soglia segnala il Climb.",
    posture:
      "Scala il CdA aerodinamico Du Bois in salita (Tops 1.15×, Hoods 1.00×, Drops 0.90×).",
    gearing:
      "Rapporto corona minima ÷ pignone massimo × circonferenza ruota determina la velocità minima alla tua cadenza.",
    ambientTemp:
      "La temperatura manuale sostituisce il profilo standard ISA nel calcolo della densità dell'aria ρ(h, T).",
  },
};
