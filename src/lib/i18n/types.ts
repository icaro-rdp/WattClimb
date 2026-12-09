export interface Messages {
  app: {
    name: string;
    tagline: string;
  };
  a11y: {
    sidebarLabel: string;
    searchModeLabel: string;
    dockLabel: string;
    closeWindowLabel: string;
  };
  modes: {
    byEffort: string;
    byAttributes: string;
    effortHintBlank: string;
  };
  sidebar: {
    searchModeLabel: string;
    radiusLabel: string;
    loadingClimbs: string;
    loadError: string;
    retry: string;
    resultsCount: string;
    emptyResultsTitle: string;
    emptyResultsBody: string;
    unverifiedSurface: string;
    continuationChip: string;
    highAltitudeChip: string;
    minorDipChip: string;
    sampleLocations: {
      lombardy: string;
      dolomites: string;
      pyrenees: string;
      girona: string;
      newYork: string;
    };
  };
  surfaces: {
    paved: string;
    cobbles: string;
    gravel: string;
    any: string;
  };
  climbCard: {
    distanceAway: string;
    lengthLabel: string;
    gainLabel: string;
    avgGradeLabel: string;
  };
  coverage: {
    outsideEurope: string;
    quickJumpLabel: string;
    noLocalChunksYet: string;
  };
  mapShell: {
    title: string;
    subtitle: string;
    centerLabel: string;
    radiusLabel: string;
    climbsPlotted: string;
    attribution: string;
  };
  dock: {
    rider: string;
    bikeGearing: string;
    surface: string;
    environment: string;
    settings: string;
    account: string;
    support: string;
    closeHint: string;
    incompleteBadge: string;
    windows: {
      riderTitle: string;
      riderDescription: string;
      bikeTitle: string;
      bikeDescription: string;
      surfaceTitle: string;
      surfaceDescription: string;
      environmentTitle: string;
      environmentDescription: string;
      settingsTitle: string;
      settingsDescription: string;
      accountTitle: string;
      accountDescription: string;
      supportTitle: string;
      supportDescription: string;
      supportCta: string;
    };
  };
  settings: {
    languageLabel: string;
    languageAutoHint: string;
    themeLabel: string;
    dark: string;
    light: string;
    unitsLabel: string;
    metric: string;
    imperial: string;
  };
  tooltips: {
    infoAriaLabel: string;
    searchMode: string;
    radius: string;
    unverifiedSurface: string;
    continuation: string;
    units: string;
  };
}
