import type { Messages } from "../types";

export const enMessages: Messages = {
  app: {
    name: "WattClimb",
    tagline: "Effort-based & attribute cycling climb discovery",
  },
  a11y: {
    sidebarLabel: "Climb Discovery Sidebar",
    searchModeLabel: "Search mode",
    dockLabel: "Workspace Dock",
    closeWindowLabel: "Close",
  },
  modes: {
    byEffort: "By Effort",
    byAttributes: "By Attributes",
    effortHintBlank:
      "Complete your Rider Profile biometrics in the Dock to unlock Target Effort, Effort Window, and Match Score.",
  },
  sidebar: {
    searchModeLabel: "Search mode",
    radiusLabel: "Radius",
    loadingClimbs: "Loading local Climb chunks…",
    loadError: "Unable to load Climb chunks from the local dataset route.",
    retry: "Retry",
    resultsCount: "{count} Climbs within {radius}",
    emptyResultsTitle: "No Climbs in this local radius",
    emptyResultsBody:
      "The committed fixture covers Lombardy, Stelvio, Dolomites, and Pyrenees cells. Try Lombardy / Alps or widen the radius up to 100 km.",
    unverifiedSurface: "unverified",
    continuationChip: "Continues → {gap} gap",
    highAltitudeChip: "> 1,500 m",
    minorDipChip: "Includes brief dip (-{loss})",
    sampleLocations: {
      lombardy: "Lombardy / Alps",
      dolomites: "Dolomites",
      pyrenees: "Pyrenees",
      girona: "Girona",
      newYork: "New York (Outside EU)",
    },
  },
  surfaces: {
    paved: "Paved",
    cobbles: "Cobbles",
    gravel: "Gravel",
    any: "Any",
  },
  climbCard: {
    distanceAway: "{distance} away",
    lengthLabel: "Length",
    gainLabel: "Gain",
    avgGradeLabel: "Avg grade",
  },
  coverage: {
    outsideEurope:
      "WattClimb currently covers Europe — worldwide coverage is in progress",
    quickJumpLabel: "Quick jump:",
    noLocalChunksYet:
      "Inside Europe coverage, but no local chunks exist here in the current fixture build.",
  },
  mapShell: {
    title: "Climb Map Canvas",
    subtitle:
      "Full-bleed MapLibre GL JS canvas slot ready for interactive pins, grade polylines, and Effort Window sync.",
    centerLabel: "Center",
    radiusLabel: "Radius",
    climbsPlotted: "{count} Climbs matched",
    attribution: "MapLibre slot · OpenFreeMap & © OpenStreetMap contributors",
  },
  dock: {
    rider: "Rider Profile",
    bikeGearing: "Gearing Setup",
    surface: "Surface",
    environment: "Environment",
    settings: "Settings",
    account: "Account",
    support: "Support",
    closeHint: "Esc or click outside to close",
    incompleteBadge: "Biometrics pending",
    windows: {
      riderTitle: "Rider Profile",
      riderDescription:
        "Weight, height, FTP, minimum comfortable cadence, and climbing posture will configure Effort Window & Match Score evaluation in the next milestone.",
      bikeTitle: "Gearing Setup",
      bikeDescription:
        "Bike + gear weight, lowest chainring-to-cassette gear ratio, and tire circumference determine steepest-pitch cadence viability.",
      surfaceTitle: "Preferred Surface",
      surfaceDescription:
        "Choose default road surface preferences (Paved, Cobbles, Gravel, or Any) and unverified OSM surface handling.",
      environmentTitle: "Environment",
      environmentDescription:
        "Override ambient temperature for air density ρ(h, T) or keep standard ISA elevation lapse.",
      settingsTitle: "Settings",
      settingsDescription:
        "Configure bilingual IT / EN language, Light / Dark macOS glass appearance, and unit system.",
      accountTitle: "Account & Sync",
      accountDescription:
        "Local guest mode is active. Supabase Auth, friends-only beta gate, and EU/GDPR export/delete controls connect here.",
      supportTitle: "Support WattClimb",
      supportDescription:
        "WattClimb runs free and non-commercial on Vercel Hobby, Cloudflare R2, and Supabase Free.",
      supportCta: "Buy Me a Coffee",
    },
  },
  settings: {
    languageLabel: "Language",
    languageAutoHint: "Auto-detected from browser locale (it* → IT, else EN)",
    themeLabel: "Appearance",
    dark: "Dark",
    light: "Light",
    unitsLabel: "Units",
    metric: "Metric",
    imperial: "Imperial",
  },
  tooltips: {
    infoAriaLabel: "More information",
    searchMode:
      "By Attributes browses Climbs by physical properties. By Effort matches a Target Effort to an Effort Window and 0–100 Match Score using your Rider Profile.",
    radius:
      "Measured from the search center to each Climb's base coordinate (up to 100 km / 62 mi).",
    unverifiedSurface:
      "OpenStreetMap lacked an explicit surface tag, so road surface and rolling resistance were inferred from road class.",
    continuation:
      "Two nearby uphill Climb sections separated by an interruption beyond Pass 2 merge caps are linked as a continuation.",
    units:
      "Defaults from browser locale (en-US → Imperial, else Metric). Physics and storage always stay in canonical SI units.",
  },
};
