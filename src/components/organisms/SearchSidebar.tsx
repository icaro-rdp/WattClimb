"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Globe,
  Moon,
  Mountain,
  RefreshCw,
  Sun,
} from "lucide-react";
import {
  IconButton,
  InfoTooltip,
  Spinner,
  TogglePill,
} from "@/components/atoms";
import { ClimbListItem } from "@/components/molecules";
import { Button } from "@/components/ui/button";
import {
  ALLOWED_RADII_KM,
  type RadiusLoadResult,
  type SearchRadiusKm,
} from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme/ThemeProvider";
import { formatRadiusKm, useUnits } from "@/lib/units";

export type SearchMode = "byEffort" | "byAttributes";

export interface SearchSidebarProps {
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  radiusKm: SearchRadiusKm;
  onRadiusChange: (radiusKm: SearchRadiusKm) => void;
  result: RadiusLoadResult | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenRiderDock: () => void;
}

export function SearchSidebar({
  mode,
  onModeChange,
  radiusKm,
  onRadiusChange,
  result,
  loading,
  error,
  onRetry,
  onOpenRiderDock,
}: SearchSidebarProps) {
  const { locale, toggleLocale, messages, format } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { unitSystem } = useUnits();

  return (
    <aside
      aria-label={messages.a11y.sidebarLabel}
      className="glass-panel flex h-full w-full flex-col rounded-none border-y-0 border-l-0"
    >
      {/* Header */}
      <header className="flex items-start justify-between gap-3 border-b border-border/80 px-5 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary ring-1 ring-primary/30">
              <Mountain className="size-4" />
            </span>
            <h1 className="text-base font-semibold tracking-tight text-foreground">
              {messages.app.name}
            </h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {messages.app.tagline}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="glass"
            size="sm"
            onClick={toggleLocale}
            aria-label={messages.settings.languageLabel}
            className="h-8 gap-1 rounded-full px-2.5 text-[11px] font-semibold"
          >
            <Globe className="size-3" />
            {locale.toUpperCase()}
          </Button>
          <IconButton
            size="sm"
            onClick={toggleTheme}
            aria-label={messages.settings.themeLabel}
            title={
              theme === "dark" ? messages.settings.light : messages.settings.dark
            }
          >
            {theme === "dark" ? (
              <Sun className="size-3.5" />
            ) : (
              <Moon className="size-3.5" />
            )}
          </IconButton>
        </div>
      </header>

      {/* Search Mode + Radius */}
      <div className="space-y-3.5 border-b border-border/80 px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <span>{messages.sidebar.searchModeLabel}</span>
            <InfoTooltip
              content={messages.tooltips.searchMode}
              label={messages.tooltips.infoAriaLabel}
              side="right"
            />
          </div>
          <TogglePill<SearchMode>
            size="sm"
            ariaLabel={messages.a11y.searchModeLabel}
            value={mode}
            onValueChange={(nextMode) => {
              onModeChange(nextMode);
              if (nextMode === "byEffort") {
                onOpenRiderDock();
              }
            }}
            options={[
              { value: "byAttributes", label: messages.modes.byAttributes },
              { value: "byEffort", label: messages.modes.byEffort },
            ]}
          />
        </div>

        <AnimatePresence initial={false}>
          {mode === "byEffort" ? (
            <motion.div
              key="effort-hint"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-200"
            >
              {messages.modes.effortHintBlank}
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <span>{messages.sidebar.radiusLabel}</span>
            <InfoTooltip
              content={messages.tooltips.radius}
              label={messages.tooltips.infoAriaLabel}
              side="right"
            />
          </div>
          <TogglePill<`${SearchRadiusKm}`>
            size="sm"
            ariaLabel={messages.sidebar.radiusLabel}
            value={`${radiusKm}`}
            onValueChange={(val) =>
              onRadiusChange(Number(val) as SearchRadiusKm)
            }
            options={ALLOWED_RADII_KM.map((r) => ({
              value: `${r}` as `${SearchRadiusKm}`,
              label: formatRadiusKm(r, unitSystem),
            }))}
          />
        </div>
      </div>

      {/* Results list */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading ? (
          <div className="flex items-center gap-2 py-8 text-xs text-muted-foreground">
            <Spinner size="sm" />
            <span>{messages.sidebar.loadingClimbs}</span>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs">
            <div className="flex items-center gap-2 font-medium text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              <span>{messages.sidebar.loadError}</span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {error}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRetry}
              className="mt-2.5 h-7 gap-1.5 text-[11px]"
            >
              <RefreshCw className="size-3" />
              {messages.sidebar.retry}
            </Button>
          </div>
        ) : result ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span className="tabular-nums">
                {format(messages.sidebar.resultsCount, {
                  count: result.climbs.length,
                  radius: formatRadiusKm(radiusKm, unitSystem),
                })}
              </span>
            </div>

            {result.climbs.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="glass-subtle rounded-2xl p-4 text-xs"
              >
                <div className="font-medium text-foreground">
                  {messages.sidebar.emptyResultsTitle}
                </div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  {result.coverage.inCoverageRegion
                    ? messages.coverage.noLocalChunksYet
                    : messages.sidebar.emptyResultsBody}
                </p>
              </motion.div>
            ) : (
              <ul className="space-y-2.5">
                {result.climbs.map(({ climb, distanceKm }, index) => (
                  <ClimbListItem
                    key={climb.id}
                    climb={climb}
                    distanceKm={distanceKm}
                    index={index}
                  />
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
