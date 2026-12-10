"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Bike,
  CloudSun,
  Coffee,
  Layers,
  Settings,
  ShieldUser,
  UserRound,
} from "lucide-react";
import { type StatusDotTone } from "@/components/atoms";
import { DockIconTrigger } from "@/components/molecules";
import { Separator } from "@/components/ui/separator";
import { useI18n } from "@/lib/i18n";
import { useRiderProfile } from "@/lib/profile";
import {
  AccountWindow,
  BikeGearingWindow,
  EnvironmentWindow,
  RiderWindow,
  SettingsWindow,
  SupportWindow,
  SurfaceWindow,
  SyncConflictToast,
} from "./dock";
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
  const { messages } = useI18n();
  const {
    isRiderComplete,
    isBikeComplete,
    authStatus,
    syncStatus,
    conflictLocalSnapshot,
  } = useRiderProfile();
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

  const accountDotTone: StatusDotTone | undefined =
    syncStatus === "error" || conflictLocalSnapshot !== null
      ? "warning"
      : authStatus === "authenticated"
        ? "success"
        : undefined;

  const renderWindowBody = () => {
    switch (activeTab) {
      case "rider":
        return <RiderWindow />;
      case "bike":
        return <BikeGearingWindow />;
      case "surface":
        return <SurfaceWindow />;
      case "environment":
        return <EnvironmentWindow />;
      case "settings":
        return <SettingsWindow />;
      case "account":
        return <AccountWindow />;
      case "support":
        return <SupportWindow />;
      default:
        return null;
    }
  };

  return (
    <div
      ref={dockContainerRef}
      className="pointer-events-none flex flex-col items-center gap-3"
    >
      <SyncConflictToast />

      <DockPopoverWindow
        id="wattclimb-dock-popover"
        open={activeTab !== null}
        activeKey={activeTab}
        title={activeMeta?.title ?? ""}
        pending={
          (activeTab === "rider" && !isRiderComplete) ||
          (activeTab === "bike" && !isBikeComplete)
        }
        onClose={() => onActiveTabChange(null)}
        containerRef={dockContainerRef}
      >
        {renderWindowBody()}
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
          dotTone={isRiderComplete ? "success" : "warning"}
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("rider")}
        />
        <DockIconTrigger
          label={messages.dock.bikeGearing}
          icon={<Bike className="size-4" />}
          active={activeTab === "bike"}
          dotTone={isBikeComplete ? "success" : "warning"}
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("bike")}
        />
        <DockIconTrigger
          label={messages.dock.surface}
          icon={<Layers className="size-4" />}
          active={activeTab === "surface"}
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
          ariaControls="wattclimb-dock-popover"
          onClick={() => toggleTab("settings")}
        />
        <DockIconTrigger
          label={messages.dock.account}
          icon={<ShieldUser className="size-4" />}
          active={activeTab === "account"}
          dotTone={accountDotTone}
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
