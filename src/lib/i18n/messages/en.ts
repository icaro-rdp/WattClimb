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
    effortPreviewBanner:
      "Live Target Effort preview: {power} W (88% FTP) · {duration} min · {cadence} RPM min",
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
    riderSummaryStrip: "{weight} · {ftp} W ({wkg} W/kg) · {gear} · {cadence} RPM",
    matchScoreLabel: "Match {score}",
    minRpmLabel: "min {rpm} RPM",
    cadenceLimitedLabel: "Cadence limited",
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
    completeBadge: "Ready",
    windows: {
      riderTitle: "Rider Profile",
      riderDescription:
        "Weight, height, FTP, minimum comfortable cadence, and posture drive Effort Window & Match Score physics.",
      bikeTitle: "Gearing Setup",
      bikeDescription:
        "Bike + gear weight, lowest gear ratio, and wheel circumference determine steepest-pitch cadence viability.",
      surfaceTitle: "Preferred Surface",
      surfaceDescription:
        "Choose default road surface preferences and whether unverified OSM surface tags are included.",
      environmentTitle: "Environment",
      environmentDescription:
        "Override ambient temperature for air density ρ(h, T) or use the standard ISA elevation lapse.",
      settingsTitle: "Settings",
      settingsDescription:
        "Configure bilingual IT / EN language, Light / Dark macOS glass appearance, and unit system.",
      accountTitle: "Account & Sync",
      accountDescription:
        "Manage guest storage, optional Supabase Auth sync, JSON export, and EU/GDPR account deletion.",
      supportTitle: "Support WattClimb",
      supportDescription:
        "WattClimb runs free and non-commercial on Vercel Hobby, Cloudflare R2, and Supabase Free.",
      supportCta: "Buy Me a Coffee",
    },
  },
  profile: {
    weightLabel: "Rider weight",
    heightLabel: "Rider height",
    heightFeetLabel: "ft",
    heightInchesLabel: "in",
    ftpLabel: "FTP",
    ftpPerKgBadge: "{wkg} W/kg",
    minCadenceLabel: "Min comfortable cadence",
    advancedPhysicsToggle: "Advanced aerodynamics",
    postureLabel: "Climbing posture",
    postures: {
      tops: "Upright / Tops (1.15×)",
      hoods: "Hoods (1.00×)",
      drops: "Drops (0.90×)",
    },
    estimatedCdaLabel: "Estimated CdA: {cda} m²",
    bikeWeightLabel: "Bike + gear weight",
    bikeTypeLabel: "Bike type",
    bikeTypes: {
      road: "Road",
      gravel: "Gravel",
      mtb: "MTB",
    },
    gearingAndTiresLabel: "Gearing & tires",
    summaryFrontLabel: "Front",
    summaryRearLabel: "Rear",
    summaryTireLabel: "Tire",
    summaryWheelLabel: "Wheel",
    wheelSizeLabel: "Wheel size",
    gearingSummaryChip: "{ring}/{cog} ({ratio}) · {tire} · min {speed}",
    minViableSpeedLabel: "Min speed @ {cadence} RPM",
    advancedCustomToggle: "Advanced custom values",
    frontChainringLabel: "Smallest front chainring",
    rearCassetteLabel: "Largest rear cog",
    customTeethLabel: "Custom teeth",
    tireSizeLabel: "Tire width",
    tireCustomOption: "Custom",
    wheelCircumferenceLabel: "Wheel circumference",
    defaultSurfaceLabel: "Default surface",
    includeUnverifiedLabel: "Include unverified OSM surfaces",
    includeUnverifiedHint:
      "When enabled, roads without an explicit OSM surface tag remain visible and labeled unverified.",
    tempModeLabel: "Temperature model",
    tempModeIsa: "ISA auto",
    tempModeManual: "Manual",
    ambientTempLabel: "Ambient temperature",
    airDensitySeaLevel: "0 m: {rho} kg/m³",
    airDensityAltitude: "1,500 m: {rho} kg/m³",
    isaFormulaHint: "ISA lapse uses 15 °C at sea level (-6.5 °C / 1,000 m).",
    invalidNumberHint: "Enter a valid number.",
    outOfRangeHint: "Enter a value between {min} and {max} {unit}.",
    missingBiometricsHint: "Required to unlock Effort Search.",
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
    privacyLink: "Privacy & EU/GDPR Policy",
  },
  account: {
    guestStatus: "Guest mode (local browser)",
    guestDescription:
      "Your Rider Profile is stored locally in this browser. Sign in to sync across devices.",
    signedInAs: "Signed in as {email}",
    memoryFallbackNotice:
      "Browser storage is restricted; keeping your Rider Profile in memory for this session.",
    syncStatuses: {
      local_only: "Local only",
      syncing: "Syncing…",
      synced: "Synced to EU cloud",
      error: "Sync error",
    },
    signInWithGoogle: "Continue with Google",
    magicLinkEmailLabel: "Email magic link",
    magicLinkEmailPlaceholder: "you@example.com",
    sendMagicLink: "Send magic link",
    magicLinkSent: "Magic link sent to {email}. Check your inbox.",
    supabaseUnconfiguredNotice:
      "Cloud sync is inactive in local dev (no Supabase credentials configured). Guest mode works fully in localStorage.",
    signOut: "Sign out",
    resetLocalProfile: "Clear local Rider Profile",
    exportJson: "Export my profile (JSON)",
    deleteAccount: "Delete my account & data",
    deleteConfirmPrompt:
      "Permanently delete your Supabase account, tester access, and cloud Rider Profile?",
    deleteConfirmAction: "Confirm delete",
    deleteCancel: "Cancel",
    deleting: "Deleting…",
    conflictToastTitle: "Cloud Rider Profile loaded",
    conflictToastBody:
      "Your signed-in profile differed from local edits in this browser.",
    keepLocalEdits: "Keep local edits?",
    dismissConflict: "Keep cloud",
    openFullLogin: "Open sign-in page",
  },
  authPages: {
    backToWorkspace: "Back to WattClimb",
    loginTitle: "Sign in to WattClimb",
    loginSubtitle:
      "Sync your Rider Profile in the EU cloud with Google or an email magic link.",
    friendsOnlyNotice:
      "Private beta is active (friends-only access). Sign in with an approved tester email to enter.",
    continueAsGuest: "Continue as guest (localStorage)",
    authErrorDefault: "Authentication could not be completed. Please try again.",
    authErrorNotConfigured:
      "friends_only mode is enabled, but Supabase credentials are not configured.",
    authErrorCallback:
      "Your sign-in link expired or was already used. Request a new magic link or retry Google sign-in.",
    pendingTitle: "Private beta — access pending",
    pendingSubtitle:
      "Your account is verified, and your tester invite is awaiting approval.",
    pendingSignedInAs: "Signed in as {email}",
    pendingBody:
      "Ask the WattClimb maintainer to approve your email in the tester list, then click Check access again.",
    checkAccessAgain: "Check access again",
    privacyTitle: "Privacy & EU/GDPR Notice",
    privacySubtitle:
      "Minimal, strictly functional storage hosted in the EU (Frankfurt, eu-central-1).",
    privacyLead:
      "WattClimb is a free, non-commercial cycling tool. We do not use advertising trackers, analytics cookies, or third-party data brokers.",
    privacySections: {
      dataTitle: "1. What we store",
      dataItems: [
        "Rider Profile JSON (biometrics, Gearing Setup, surface, posture, cadence, and unit/temperature preferences) in your browser's localStorage and, if you sign in, in Supabase Postgres.",
        "Authentication email, user ID, and beta tester flag (user_access) when you choose to sign in via Google OAuth or Email Magic Link.",
      ],
      storageTitle: "2. Cookies & local storage",
      storageBody:
        "Only strictly necessary session cookies (Supabase SSR auth) and functional localStorage preferences (theme, language, units, Rider Profile) are used.",
      rightsTitle: "3. Your GDPR rights (Export & Erasure)",
      rightsBody:
        "From the Account window in the Dock you can export your Rider Profile as JSON in one click or permanently delete your account and all cloud/local data immediately.",
      hostingTitle: "4. Hosting region",
      hostingBody:
        "Supabase Auth & Postgres are provisioned in eu-central-1 (Frankfurt, EU). Static Climb chunks are served read-only without personal data.",
    },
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
    ftp: "Functional Threshold Power in watts. Drives Target Effort speed, duration, and W/kg power ratio.",
    minCadence:
      "Lowest comfortable pedaling cadence on steep pitches. Any 100 m section dropping below this cadence flags the Climb.",
    posture:
      "Scales Du Bois aerodynamic CdA during climbs (Upright/Tops 1.15×, Hoods 1.00×, Drops 0.90×).",
    gearing:
      "Lowest chainring ÷ largest cassette cog × wheel circumference sets minimum speed at your minimum cadence.",
    ambientTemp:
      "Optional ambient temperature overrides the ISA lapse model when computing air density ρ(h, T).",
  },
};
