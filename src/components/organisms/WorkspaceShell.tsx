"use client";

import * as React from "react";
import { DiscoveryWorkspaceTemplate } from "@/components/templates";
import {
  DEFAULT_RADIUS_KM,
  defaultClimbChunkLoader,
  type RadiusLoadResult,
  type SearchRadiusKm,
} from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { evaluateClimbsForEffort } from "@/lib/physics";
import {
  isRiderProfileComplete,
  toRiderPhysicsInput,
  useRiderProfile,
} from "@/lib/profile";
import { CoverageBanner } from "./CoverageBanner";
import { EffortPreviewToast } from "./EffortPreviewToast";
import { FloatingGlassDock, type DockTabId } from "./FloatingGlassDock";
import { MapCanvasShell } from "./MapCanvasShell";
import { SAMPLE_LOCATIONS, type SampleLocation } from "./sample-locations";
import { SearchSidebar, type SearchMode } from "./SearchSidebar";

interface LoadState {
  requestKey: string;
  result: RadiusLoadResult | null;
  error: string | null;
}

export function WorkspaceShell() {
  const { messages } = useI18n();
  const { profile, isComplete, isRiderComplete } = useRiderProfile();
  const [userPinnedMode, setUserPinnedMode] = React.useState<SearchMode | null>(
    null
  );
  const [selectedLocation, setSelectedLocation] =
    React.useState<SampleLocation>(SAMPLE_LOCATIONS[0]!);
  const [radiusKm, setRadiusKm] =
    React.useState<SearchRadiusKm>(DEFAULT_RADIUS_KM);
  const [activeDockTab, setActiveDockTab] = React.useState<DockTabId | null>(
    null
  );
  const [effortToastDismissed, setEffortToastDismissed] =
    React.useState(false);
  const [reloadNonce, setReloadNonce] = React.useState(0);
  const [loadState, setLoadState] = React.useState<LoadState>({
    requestKey: "",
    result: null,
    error: null,
  });

  // Defaults to By Attributes when biometrics are blank, and automatically enters By Effort once complete
  const mode: SearchMode =
    userPinnedMode ?? (isComplete ? "byEffort" : "byAttributes");

  const handleModeChange = (nextMode: SearchMode) => {
    setUserPinnedMode(nextMode);
    if (nextMode === "byEffort") {
      setEffortToastDismissed(false);
    }
  };

  const requestKey = `${selectedLocation.id}:${radiusKm}:${reloadNonce}`;

  React.useEffect(() => {
    let cancelled = false;

    defaultClimbChunkLoader
      .loadClimbsInRadius({
        lat: selectedLocation.lat,
        lon: selectedLocation.lon,
        radiusKm,
      })
      .then((loaded) => {
        if (!cancelled) {
          setLoadState({
            requestKey,
            result: loaded,
            error: null,
          });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadState((prev) => ({
            requestKey,
            result: prev.result,
            error: err instanceof Error ? err.message : String(err),
          }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, selectedLocation.lat, selectedLocation.lon, radiusKm]);

  const loading = loadState.requestKey !== requestKey;
  const result = loadState.result;
  const error = loadState.requestKey === requestKey ? loadState.error : null;

  const surfaceFilteredClimbs = React.useMemo(() => {
    if (!result) {
      return [];
    }
    return result.climbs.filter(({ climb }) => {
      if (!profile.includeUnverifiedSurface && climb.surfaceInferred) {
        return false;
      }
      if (
        profile.defaultSurface !== "any" &&
        climb.surface !== profile.defaultSurface
      ) {
        return false;
      }
      return true;
    });
  }, [result, profile.defaultSurface, profile.includeUnverifiedSurface]);

  const completeProfile = isRiderProfileComplete(profile) ? profile : null;
  const effortTargetPowerW = completeProfile
    ? Math.round(completeProfile.ftpW * 0.88)
    : null;

  const effortResults = React.useMemo(() => {
    if (mode !== "byEffort" || !completeProfile || !effortTargetPowerW) {
      return null;
    }
    const batch = evaluateClimbsForEffort(
      surfaceFilteredClimbs,
      toRiderPhysicsInput(completeProfile),
      {
        powerLowW: effortTargetPowerW,
        powerHighW: effortTargetPowerW,
        durationMin: 20,
      },
      {
        surface: profile.defaultSurface,
        sortBy: "best_match",
        showCadenceLimited: true,
      }
    );
    return batch.results;
  }, [
    mode,
    completeProfile,
    effortTargetPowerW,
    surfaceFilteredClimbs,
    profile.defaultSurface,
  ]);

  const showCoverageBanner =
    result !== null && !result.coverage.inCoverageRegion;

  const plottedCount =
    mode === "byEffort" && effortResults
      ? effortResults.length
      : surfaceFilteredClimbs.length;

  return (
    <>
      <EffortPreviewToast
        visible={
          mode === "byEffort" &&
          isComplete &&
          effortTargetPowerW !== null &&
          !effortToastDismissed
        }
        targetPowerW={effortTargetPowerW}
        onDismiss={() => setEffortToastDismissed(true)}
      />
      <DiscoveryWorkspaceTemplate
      sidebar={
        <SearchSidebar
          mode={mode}
          onModeChange={handleModeChange}
          radiusKm={radiusKm}
          onRadiusChange={setRadiusKm}
          result={result}
          filteredClimbs={surfaceFilteredClimbs}
          effortResults={effortResults}
          loading={loading}
          error={error}
          onRetry={() => setReloadNonce((n) => n + 1)}
          onOpenRiderDock={() =>
            setActiveDockTab(isRiderComplete ? "bike" : "rider")
          }
        />
      }
      map={
        <MapCanvasShell
          centerLat={selectedLocation.lat}
          centerLon={selectedLocation.lon}
          radiusKm={radiusKm}
          matchedCount={plottedCount}
          locationLabel={messages.sidebar.sampleLocations[selectedLocation.id]}
        />
      }
      banner={
        <CoverageBanner
          visible={showCoverageBanner}
          onQuickJump={(loc) => setSelectedLocation(loc)}
        />
      }
      dock={
        <FloatingGlassDock
          activeTab={activeDockTab}
          onActiveTabChange={setActiveDockTab}
        />
      }
    />
    </>
  );
}
