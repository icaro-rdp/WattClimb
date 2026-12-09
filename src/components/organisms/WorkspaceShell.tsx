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
import { CoverageBanner } from "./CoverageBanner";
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
  const [mode, setMode] = React.useState<SearchMode>("byAttributes");
  const [selectedLocation, setSelectedLocation] =
    React.useState<SampleLocation>(SAMPLE_LOCATIONS[0]!);
  const [radiusKm, setRadiusKm] =
    React.useState<SearchRadiusKm>(DEFAULT_RADIUS_KM);
  const [activeDockTab, setActiveDockTab] = React.useState<DockTabId | null>(
    null
  );
  const [reloadNonce, setReloadNonce] = React.useState(0);
  const [loadState, setLoadState] = React.useState<LoadState>({
    requestKey: "",
    result: null,
    error: null,
  });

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

  const showCoverageBanner =
    result !== null && !result.coverage.inCoverageRegion;

  return (
    <DiscoveryWorkspaceTemplate
      sidebar={
        <SearchSidebar
          mode={mode}
          onModeChange={setMode}
          radiusKm={radiusKm}
          onRadiusChange={setRadiusKm}
          result={result}
          loading={loading}
          error={error}
          onRetry={() => setReloadNonce((n) => n + 1)}
          onOpenRiderDock={() => setActiveDockTab("rider")}
        />
      }
      map={
        <MapCanvasShell
          centerLat={selectedLocation.lat}
          centerLon={selectedLocation.lon}
          radiusKm={radiusKm}
          matchedCount={result?.climbs.length ?? 0}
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
  );
}
