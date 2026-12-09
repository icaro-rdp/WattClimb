"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Bike,
  CloudSun,
  Coffee,
  ExternalLink,
  Layers,
  Moon,
  Settings,
  ShieldUser,
  Sun,
  UserRound,
} from "lucide-react";
import { Badge, InfoTooltip, TogglePill } from "@/components/atoms";
import { DockIconTrigger } from "@/components/molecules";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useI18n, type Locale } from "@/lib/i18n";
import { useTheme, type Theme } from "@/lib/theme/ThemeProvider";
import { useUnits, type UnitSystem } from "@/lib/units";
import { DockPopoverWindow } from "./DockPopoverWindow";

export type DockTabId =
  | "rider"
  | "bike"
  | "surface"
  | "environment"
  | "settings"
  | "account"
  | "support";

export interface FloatingGlassDockProps {
  activeTab: DockTabId | null;
  onActiveTabChange: (tab: DockTabId | null) => void;
}

export function FloatingGlassDock({
  activeTab,
  onActiveTabChange,
}: FloatingGlassDockProps) {
  const { locale, setLocale, messages } = useI18n();
  const { theme, setTheme } = useTheme();
  const { unitSystem, setUnitSystem } = useUnits();
  const dockContainerRef = React.useRef<HTMLDivElement>(null);

  const toggleTab = (id: DockTabId) => {
    onActiveTabChange(activeTab === id ? null : id);
  };

  const popoverMeta: Record<
    DockTabId,
    { title: string; subtitle: string }
  > = {
    rider: {
      title: messages.dock.windows.riderTitle,
      subtitle: messages.dock.windows.riderDescription,
    },
    bike: {
      title: messages.dock.windows.bikeTitle,
      subtitle: messages.dock.windows.bikeDescription,
    },
    surface: {
      title: messages.dock.windows.surfaceTitle,
      subtitle: messages.dock.windows.surfaceDescription,
    },
    environment: {
      title: messages.dock.windows.environmentTitle,
      subtitle: messages.dock.windows.environmentDescription,
    },
    settings: {
      title: messages.dock.windows.settingsTitle,
      subtitle: messages.dock.windows.settingsDescription,
    },
    account: {
      title: messages.dock.windows.accountTitle,
      subtitle: messages.dock.windows.accountDescription,
    },
    support: {
      title: messages.dock.windows.supportTitle,
      subtitle: messages.dock.windows.supportDescription,
    },
  };

  const activeMeta = activeTab ? popoverMeta[activeTab] : null;

  return (
    <div
      ref={dockContainerRef}
      className="pointer-events-none flex flex-col items-center gap-3"
    >
      <DockPopoverWindow
        id="wattclimb-dock-popover"
        open={activeTab !== null}
        activeKey={activeTab}
        title={activeMeta?.title ?? ""}
        subtitle={activeMeta?.subtitle}
        onClose={() => onActiveTabChange(null)}
        containerRef={dockContainerRef}
      >
        {activeTab === "settings" ? (
          <div className="space-y-3.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-medium text-foreground">
                  {messages.settings.languageLabel}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {messages.settings.languageAutoHint}
                </div>
              </div>
              <TogglePill<Locale>
                size="sm"
                ariaLabel={messages.settings.languageLabel}
                value={locale}
                onValueChange={setLocale}
                options={[
                  { value: "en", label: "EN" },
                  { value: "it", label: "IT" },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="font-medium text-foreground">
                {messages.settings.themeLabel}
              </div>
              <TogglePill<Theme>
                size="sm"
                ariaLabel={messages.settings.themeLabel}
                value={theme}
                onValueChange={setTheme}
                options={[
                  {
                    value: "dark",
                    label: (
                      <span className="inline-flex items-center gap-1">
                        <Moon className="size-3" />
                        {messages.settings.dark}
                      </span>
                    ),
                  },
                  {
                    value: "light",
                    label: (
                      <span className="inline-flex items-center gap-1">
                        <Sun className="size-3" />
                        {messages.settings.light}
                      </span>
                    ),
                  },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 font-medium text-foreground">
                <span>{messages.settings.unitsLabel}</span>
                <InfoTooltip
                  content={messages.tooltips.units}
                  label={messages.tooltips.infoAriaLabel}
                />
              </div>
              <TogglePill<UnitSystem>
                size="sm"
                ariaLabel={messages.settings.unitsLabel}
                value={unitSystem}
                onValueChange={setUnitSystem}
                options={[
                  { value: "metric", label: messages.settings.metric },
                  { value: "imperial", label: messages.settings.imperial },
                ]}
              />
            </div>
          </div>
        ) : activeTab === "support" ? (
          <div className="flex items-center justify-between gap-3 text-xs">
            <Button
              asChild
              size="sm"
              className="w-full justify-center gap-2 rounded-full"
            >
              <a
                href="https://buymeacoffee.com/igher"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Coffee className="size-3.5" />
                <span>{messages.dock.windows.supportCta}</span>
                <ExternalLink className="size-3 opacity-75" />
              </a>
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {(activeTab === "rider" || activeTab === "bike") && (
              <Badge tone="fair">{messages.dock.incompleteBadge}</Badge>
            )}
          </div>
        )}
      </DockPopoverWindow>

      <motion.nav
        aria-label={messages.a11y.dockLabel}
        initial={{ opacity: 0, y: 14, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        className="glass-dock pointer-events-auto flex items-center gap-2 rounded-full px-3 py-2.5"
      >
        <DockIconTrigger
          label={messages.dock.rider}
          icon={<UserRound className="size-4" />}
          active={activeTab === "rider"}
          dotTone="warning"
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("rider")}
        />
        <DockIconTrigger
          label={messages.dock.bikeGearing}
          icon={<Bike className="size-4" />}
          active={activeTab === "bike"}
          dotTone="warning"
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("bike")}
        />
        <DockIconTrigger
          label={messages.dock.surface}
          icon={<Layers className="size-4" />}
          active={activeTab === "surface"}
          dotTone="active"
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("surface")}
        />
        <DockIconTrigger
          label={messages.dock.environment}
          icon={<CloudSun className="size-4" />}
          active={activeTab === "environment"}
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("environment")}
        />

        <Separator orientation="vertical" className="mx-1 h-6" />

        <DockIconTrigger
          label={messages.dock.settings}
          icon={<Settings className="size-4" />}
          active={activeTab === "settings"}
          dotTone="active"
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("settings")}
        />
        <DockIconTrigger
          label={messages.dock.account}
          icon={<ShieldUser className="size-4" />}
          active={activeTab === "account"}
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("account")}
        />
        <DockIconTrigger
          label={messages.dock.support}
          icon={<Coffee className="size-4" />}
          active={activeTab === "support"}
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("support")}
        />
      </motion.nav>
    </div>
  );
}
